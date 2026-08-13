import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface CustomerData {
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  title?: string;
  industry?: string;
  website?: string;
  address?: string;
  city?: string;
  country?: string;
  status?: string;
  source?: string;
  tags?: string[];
  notes?: string;
  instagram?: string;
  instagram_url?: string;
  linkedin?: string;
  linkedin_url?: string;
  twitter?: string;
  twitter_url?: string;
  facebook?: string;
  facebook_url?: string;
  custom_fields?: Record<string, any>;
}

interface WebhookPayload {
  tenant_id: string;
  customers: CustomerData[];
  source?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const payload: WebhookPayload = await req.json();

    if (!payload.tenant_id) {
      throw new Error('tenant_id is required');
    }

    if (!payload.customers || !Array.isArray(payload.customers)) {
      throw new Error('customers array is required');
    }

    // Verify tenant exists
    const { data: tenant, error: tenantError } = await supabaseClient
      .from('tenants')
      .select('id')
      .eq('id', payload.tenant_id)
      .single();

    if (tenantError || !tenant) {
      throw new Error('Invalid tenant_id');
    }

    // Get the first admin/user from this tenant to set as created_by
    const { data: tenantUser } = await supabaseClient
      .from('user_profiles')
      .select('id')
      .eq('tenant_id', payload.tenant_id)
      .limit(1)
      .single();

    if (!tenantUser) {
      throw new Error('No user found for this tenant');
    }

    const results = {
      success: 0,
      failed: 0,
      errors: [] as string[],
    };

    // Process each customer
    for (const customerData of payload.customers) {
      try {
        // Helper function to clean data - ignore n8n preview placeholders and empty strings
        const cleanValue = (value: any): string | undefined => {
          if (!value) return undefined;
          const strValue = String(value).trim();
          // Ignore n8n preview placeholders
          if (strValue.includes('Execute previous nodes') ||
              strValue.includes('[Execute') ||
              strValue === '' ||
              strValue === 'undefined' ||
              strValue === 'null') {
            return undefined;
          }
          return strValue;
        };

        // Clean all customer data
        const cleanedData = {
          name: cleanValue(customerData.name),
          email: cleanValue(customerData.email),
          phone: cleanValue(customerData.phone),
          company: cleanValue(customerData.company),
          title: cleanValue(customerData.title),
          industry: cleanValue(customerData.industry),
          website: cleanValue(customerData.website),
          address: cleanValue(customerData.address),
          city: cleanValue(customerData.city),
          country: cleanValue(customerData.country),
          instagram: cleanValue(customerData.instagram || customerData.instagram_url),
          linkedin: cleanValue(customerData.linkedin || customerData.linkedin_url),
          twitter: cleanValue(customerData.twitter || customerData.twitter_url),
          facebook: cleanValue(customerData.facebook || customerData.facebook_url),
        };

        // Skip if no valid name or email
        if (!cleanedData.name && !cleanedData.email) {
          results.failed++;
          results.errors.push(`Skipped: No valid name or email provided`);
          continue;
        }

        // Check if customer already exists by email
        let existingCustomer = null;
        if (cleanedData.email) {
          const { data } = await supabaseClient
            .from('saforce_customers')
            .select('id')
            .eq('tenant_id', payload.tenant_id)
            .eq('email', cleanedData.email)
            .maybeSingle();
          existingCustomer = data;
        }

        if (existingCustomer) {
          // Update existing customer - only update fields that have valid values
          const updateData: any = {
            last_contact_date: new Date().toISOString(),
          };

          if (cleanedData.name) updateData.name = cleanedData.name;
          if (cleanedData.phone) updateData.phone = cleanedData.phone;
          if (cleanedData.company) updateData.company = cleanedData.company;
          if (cleanedData.title) updateData.title = cleanedData.title;
          if (cleanedData.industry) updateData.industry = cleanedData.industry;
          if (cleanedData.website) updateData.website = cleanedData.website;
          if (cleanedData.address) updateData.address = cleanedData.address;
          if (cleanedData.city) updateData.city = cleanedData.city;
          if (cleanedData.country) updateData.country = cleanedData.country;
          if (cleanedData.instagram) updateData.instagram = cleanedData.instagram;
          if (cleanedData.linkedin) updateData.linkedin = cleanedData.linkedin;
          if (cleanedData.twitter) updateData.twitter = cleanedData.twitter;
          if (cleanedData.facebook) updateData.facebook = cleanedData.facebook;
          if (customerData.status) updateData.status = customerData.status;
          if (customerData.tags) updateData.tags = customerData.tags;
          if (customerData.notes) updateData.notes = cleanValue(customerData.notes);
          if (customerData.custom_fields) updateData.custom_fields = customerData.custom_fields;

          const { error: updateError } = await supabaseClient
            .from('saforce_customers')
            .update(updateData)
            .eq('id', existingCustomer.id);

          if (updateError) {
            throw updateError;
          }
        } else {
          // Insert new customer
          const { error: insertError } = await supabaseClient
            .from('saforce_customers')
            .insert({
              tenant_id: payload.tenant_id,
              created_by: tenantUser.id,
              name: cleanedData.name || 'Unknown',
              email: cleanedData.email,
              phone: cleanedData.phone,
              company: cleanedData.company,
              title: cleanedData.title,
              industry: cleanedData.industry,
              website: cleanedData.website,
              address: cleanedData.address,
              city: cleanedData.city,
              country: cleanedData.country,
              status: customerData.status || 'prospect',
              source: customerData.source || payload.source || 'n8n_email_import',
              tags: customerData.tags,
              notes: cleanValue(customerData.notes),
              instagram: cleanedData.instagram,
              linkedin: cleanedData.linkedin,
              twitter: cleanedData.twitter,
              facebook: cleanedData.facebook,
              custom_fields: customerData.custom_fields,
              last_contact_date: new Date().toISOString(),
            });

          if (insertError) {
            throw insertError;
          }
        }

        results.success++;
      } catch (error) {
        results.failed++;
        results.errors.push(`Customer ${customerData.name}: ${error.message}`);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        results,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error processing SAForce webhook:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
