import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface CareerPortal {
  id: string;
  name: string;
  url: string;
  status: 'active' | 'paused' | 'error';
  last_scraped_at: string | null;
  total_candidates: number;
  created_at: string;
}

export interface Candidate {
  id: string;
  portal_id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  job_title: string | null;
  experience_years: number;
  skills: string[];
  education: string | null;
  resume_url: string | null;
  profile_url: string | null;
  scraped_at: string;
  created_at: string;
}

export interface ScraperLog {
  id: string;
  portal_id: string;
  robot_name: string;
  status: 'running' | 'completed' | 'failed';
  candidates_found: number;
  pages_scraped: number;
  started_at: string;
  completed_at: string | null;
  error_message: string | null;
  created_at: string;
}
