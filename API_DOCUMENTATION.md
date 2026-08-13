# SAİPATH API Documentation

SAİPATH API, platformdaki tüm özelliklere programatik erişim sağlar. Bu API ile müşteri yönetimi, AI agent oluşturma ve daha fazlasını kendi uygulamanızdan gerçekleştirebilirsiniz.

## Base URL

```
https://[YOUR_PROJECT].supabase.co/functions/v1
```

## Authentication

API'yi kullanmak için bir API anahtarına ihtiyacınız var. API anahtarınızı [API Management](#) panelinden oluşturabilirsiniz.

API anahtarınızı iki şekilde gönderebilirsiniz:

### Option 1: X-API-Key Header (Önerilen)
```bash
curl -H "X-API-Key: sk_live_your_api_key_here" \
  https://your-project.supabase.co/functions/v1/api-v1-customers
```

### Option 2: Authorization Bearer Token
```bash
curl -H "Authorization: Bearer sk_live_your_api_key_here" \
  https://your-project.supabase.co/functions/v1/api-v1-customers
```

## Rate Limiting

Her API anahtarının bir rate limit'i vardır (varsayılan: 100 istek/dakika). Rate limit'i aşarsanız `429 Too Many Requests` hatası alırsınız.

Rate limit bilgilerinizi response header'larından görebilirsiniz:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640000000
```

## Permissions

Her API anahtarı farklı izinlere sahip olabilir:

- `read_customers` - Müşteri verilerini okuma
- `write_customers` - Müşteri verilerini oluşturma, güncelleme ve silme
- `create_agent` - AI agent oluşturma ve yönetme
- `read_analytics` - Analytics verilerini okuma
- `read_agents` - AI agent'ları okuma

## Error Handling

API hataları standart HTTP status kodları ve JSON formatında döner:

```json
{
  "error": "Invalid API key",
  "details": "The provided API key is expired or invalid"
}
```

### Common Error Codes

| Status Code | Açıklama |
|------------|----------|
| 400 | Bad Request - Geçersiz istek parametreleri |
| 401 | Unauthorized - API key geçersiz veya eksik |
| 403 | Forbidden - İzin yetersiz |
| 404 | Not Found - Kaynak bulunamadı |
| 429 | Too Many Requests - Rate limit aşıldı |
| 500 | Internal Server Error - Sunucu hatası |

---

## Endpoints

### Customers API

Müşteri yönetimi için endpoint'ler.

#### List Customers

Tüm müşterileri listeler (sayfalama destekli).

```http
GET /api-v1-customers
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | integer | 1 | Sayfa numarası |
| limit | integer | 50 | Sayfa başına kayıt (max: 100) |
| status | string | - | Durum filtresi (prospect, active, customer, inactive, lost) |
| search | string | - | İsim, email veya şirket araması |

**Örnek İstek:**

```bash
curl -X GET \
  "https://your-project.supabase.co/functions/v1/api-v1-customers?page=1&limit=10&status=prospect" \
  -H "X-API-Key: sk_live_your_api_key"
```

**Başarılı Response (200 OK):**

```json
{
  "success": true,
  "data": [
    {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "name": "Ahmet Yılmaz",
      "email": "ahmet@example.com",
      "phone": "+90 555 123 4567",
      "company": "Example Inc",
      "title": "CEO",
      "industry": "Technology",
      "status": "prospect",
      "source": "api",
      "tags": ["vip", "enterprise"],
      "last_contact_date": "2024-01-15T10:30:00Z",
      "instagram": null,
      "linkedin": "https://linkedin.com/in/ahmetyilmaz",
      "twitter": null,
      "facebook": null,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 145,
    "total_pages": 15
  }
}
```

**Required Permission:** `read_customers`

---

#### Get Customer

Belirli bir müşteriyi getirir.

```http
GET /api-v1-customers/{customer_id}
```

**Örnek İstek:**

```bash
curl -X GET \
  "https://your-project.supabase.co/functions/v1/api-v1-customers/123e4567-e89b-12d3-a456-426614174000" \
  -H "X-API-Key: sk_live_your_api_key"
```

**Başarılı Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "name": "Ahmet Yılmaz",
    "email": "ahmet@example.com",
    "phone": "+90 555 123 4567",
    "company": "Example Inc",
    "title": "CEO",
    "industry": "Technology",
    "status": "prospect",
    "source": "api",
    "tags": ["vip", "enterprise"],
    "last_contact_date": "2024-01-15T10:30:00Z",
    "instagram": null,
    "linkedin": "https://linkedin.com/in/ahmetyilmaz",
    "twitter": null,
    "facebook": null,
    "created_at": "2024-01-01T00:00:00Z"
  }
}
```

**Required Permission:** `read_customers`

---

#### Create Customer

Yeni müşteri oluşturur.

```http
POST /api-v1-customers
```

**Request Body:**

```json
{
  "name": "Ahmet Yılmaz",
  "email": "ahmet@example.com",
  "phone": "+90 555 123 4567",
  "company": "Example Inc",
  "title": "CEO",
  "industry": "Technology",
  "status": "prospect",
  "source": "api"
}
```

**Required Fields:** `name`, `email`

**Örnek İstek:**

```bash
curl -X POST \
  "https://your-project.supabase.co/functions/v1/api-v1-customers" \
  -H "X-API-Key: sk_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Ahmet Yılmaz",
    "email": "ahmet@example.com",
    "phone": "+90 555 123 4567",
    "company": "Example Inc",
    "status": "prospect"
  }'
```

**Başarılı Response (201 Created):**

```json
{
  "success": true,
  "data": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "name": "Ahmet Yılmaz",
    "email": "ahmet@example.com",
    "phone": "+90 555 123 4567",
    "company": "Example Inc",
    "title": null,
    "industry": null,
    "status": "prospect",
    "source": "api",
    "created_at": "2024-01-20T15:30:00Z"
  }
}
```

**Required Permission:** `write_customers`

---

#### Update Customer

Mevcut müşteriyi günceller.

```http
PUT /api-v1-customers/{customer_id}
```

**Request Body:** (Tüm alanlar opsiyoneldir)

```json
{
  "name": "Ahmet Yılmaz",
  "email": "ahmet.yilmaz@example.com",
  "phone": "+90 555 999 8888",
  "status": "customer"
}
```

**Örnek İstek:**

```bash
curl -X PUT \
  "https://your-project.supabase.co/functions/v1/api-v1-customers/123e4567-e89b-12d3-a456-426614174000" \
  -H "X-API-Key: sk_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "customer",
    "phone": "+90 555 999 8888"
  }'
```

**Başarılı Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "name": "Ahmet Yılmaz",
    "email": "ahmet.yilmaz@example.com",
    "phone": "+90 555 999 8888",
    "status": "customer",
    "updated_at": "2024-01-20T16:00:00Z"
  }
}
```

**Required Permission:** `write_customers`

---

#### Delete Customer

Müşteriyi siler.

```http
DELETE /api-v1-customers/{customer_id}
```

**Örnek İstek:**

```bash
curl -X DELETE \
  "https://your-project.supabase.co/functions/v1/api-v1-customers/123e4567-e89b-12d3-a456-426614174000" \
  -H "X-API-Key: sk_live_your_api_key"
```

**Başarılı Response (200 OK):**

```json
{
  "success": true,
  "message": "Customer deleted successfully"
}
```

**Required Permission:** `write_customers`

---

### AI Agents API

AI agent oluşturma ve yönetimi için endpoint'ler.

#### List AI Agents

Tüm AI agent'ları listeler.

```http
GET /api-v1-agents
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | integer | 1 | Sayfa numarası |
| limit | integer | 50 | Sayfa başına kayıt (max: 100) |
| platform | string | - | Platform filtresi (vapi, elevenlabs) |

**Örnek İstek:**

```bash
curl -X GET \
  "https://your-project.supabase.co/functions/v1/api-v1-agents?page=1&limit=10" \
  -H "X-API-Key: sk_live_your_api_key"
```

**Başarılı Response (200 OK):**

```json
{
  "success": true,
  "data": [
    {
      "id": "agent_123",
      "name": "Sales Assistant",
      "description": "AI assistant for sales calls",
      "platform": "vapi",
      "voice_id": "21m00Tcm4TlvDq8ikWAM",
      "voice_provider": "elevenlabs",
      "system_prompt": "You are a helpful sales assistant...",
      "greeting_message": "Hello, how can I help you today?",
      "language": "en",
      "is_active": true,
      "vapi_assistant_id": "vapi_abc123",
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 5,
    "total_pages": 1
  }
}
```

**Required Permission:** `read_agents` veya `create_agent`

---

#### Get AI Agent

Belirli bir AI agent'ı getirir.

```http
GET /api-v1-agents/{agent_id}
```

**Örnek İstek:**

```bash
curl -X GET \
  "https://your-project.supabase.co/functions/v1/api-v1-agents/agent_123" \
  -H "X-API-Key: sk_live_your_api_key"
```

**Başarılı Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "id": "agent_123",
    "name": "Sales Assistant",
    "description": "AI assistant for sales calls",
    "platform": "vapi",
    "voice_id": "21m00Tcm4TlvDq8ikWAM",
    "voice_provider": "elevenlabs",
    "system_prompt": "You are a helpful sales assistant...",
    "greeting_message": "Hello, how can I help you today?",
    "language": "en",
    "is_active": true,
    "vapi_assistant_id": "vapi_abc123",
    "webhook_url": "https://yourapp.com/webhooks/agent",
    "created_at": "2024-01-01T00:00:00Z"
  }
}
```

**Required Permission:** `read_agents` veya `create_agent`

---

#### Create AI Agent

Yeni AI agent oluşturur. Agent hem SAİPATH veritabanında hem de seçilen platformda (Vapi/ElevenLabs) oluşturulur.

```http
POST /api-v1-agents
```

**Request Body:**

```json
{
  "name": "Sales Assistant",
  "description": "AI assistant for sales calls",
  "platform": "vapi",
  "voice_id": "21m00Tcm4TlvDq8ikWAM",
  "voice_provider": "elevenlabs",
  "system_prompt": "You are a helpful sales assistant specialized in B2B sales. Be professional and friendly.",
  "greeting_message": "Hello! I'm your AI sales assistant. How can I help you today?",
  "language": "en",
  "webhook_url": "https://yourapp.com/webhooks/agent"
}
```

**Required Fields:** `name`, `platform`

**Platform Options:**
- `vapi` - Vapi.ai için (sesli telefon görüşmeleri)
- `elevenlabs` - ElevenLabs için (conversational AI)

**Örnek İstek:**

```bash
curl -X POST \
  "https://your-project.supabase.co/functions/v1/api-v1-agents" \
  -H "X-API-Key: sk_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sales Assistant",
    "platform": "vapi",
    "voice_id": "21m00Tcm4TlvDq8ikWAM",
    "system_prompt": "You are a helpful sales assistant.",
    "greeting_message": "Hello! How can I help you?"
  }'
```

**Başarılı Response (201 Created):**

```json
{
  "success": true,
  "data": {
    "id": "agent_123",
    "name": "Sales Assistant",
    "platform": "vapi",
    "vapi_assistant_id": "vapi_abc123",
    "external_id": "vapi_abc123",
    "is_active": true,
    "created_at": "2024-01-20T15:30:00Z",
    "platform_response": {
      "id": "vapi_abc123",
      "name": "Sales Assistant",
      "model": {
        "provider": "openai",
        "model": "gpt-4"
      }
    }
  }
}
```

**Required Permission:** `create_agent`

**Not:** Agent oluşturmak için tenant'ınızın ilgili platform API key'leri (Vapi API Key, ElevenLabs API Key) ayarlanmış olmalıdır.

---

#### Update AI Agent

Mevcut AI agent'ı günceller.

```http
PUT /api-v1-agents/{agent_id}
```

**Request Body:** (Tüm alanlar opsiyoneldir)

```json
{
  "name": "Updated Sales Assistant",
  "description": "Updated description",
  "system_prompt": "Updated system prompt",
  "greeting_message": "Updated greeting",
  "is_active": false,
  "webhook_url": "https://yourapp.com/new-webhook"
}
```

**Örnek İstek:**

```bash
curl -X PUT \
  "https://your-project.supabase.co/functions/v1/api-v1-agents/agent_123" \
  -H "X-API-Key: sk_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "is_active": false,
    "description": "Temporarily disabled for maintenance"
  }'
```

**Başarılı Response (200 OK):**

```json
{
  "success": true,
  "data": {
    "id": "agent_123",
    "name": "Sales Assistant",
    "description": "Temporarily disabled for maintenance",
    "is_active": false,
    "updated_at": "2024-01-20T16:00:00Z"
  }
}
```

**Required Permission:** `create_agent`

---

#### Delete AI Agent

AI agent'ı siler.

```http
DELETE /api-v1-agents/{agent_id}
```

**Örnek İstek:**

```bash
curl -X DELETE \
  "https://your-project.supabase.co/functions/v1/api-v1-agents/agent_123" \
  -H "X-API-Key: sk_live_your_api_key"
```

**Başarılı Response (200 OK):**

```json
{
  "success": true,
  "message": "Agent deleted successfully"
}
```

**Required Permission:** `create_agent`

---

## Webhooks

SAİPATH, belirli olaylar gerçekleştiğinde otomatik olarak webhook'larınızı tetikler.

### Webhook Setup

1. API Management panelinden bir webhook URL'i tanımlayın
2. Dinlemek istediğiniz event'leri seçin
3. Webhook secret'ınızı güvenli bir yerde saklayın

### Webhook Events

| Event | Açıklama |
|-------|----------|
| `customer.created` | Yeni müşteri oluşturulduğunda |
| `customer.updated` | Müşteri güncellendiğinde |
| `customer.deleted` | Müşteri silindiğinde |
| `agent.created` | Yeni AI agent oluşturulduğunda |
| `agent.completed` | AI agent görüşmeyi tamamladığında |
| `deal.won` | Fırsat kazanıldığında |
| `deal.lost` | Fırsat kaybedildiğinde |

### Webhook Payload

Her webhook isteği şu formatta gelir:

```json
{
  "event": "customer.created",
  "data": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "name": "Ahmet Yılmaz",
    "email": "ahmet@example.com",
    "status": "prospect",
    "created_at": "2024-01-20T15:30:00Z"
  },
  "timestamp": "2024-01-20T15:30:01Z"
}
```

### Webhook Security

Webhook'larınızı doğrulamak için `X-Webhook-Signature` header'ını kontrol edin:

```javascript
const crypto = require('crypto');

function verifyWebhook(payload, signature, secret) {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');

  return signature === expectedSignature;
}

// Express.js örneği
app.post('/webhook', (req, res) => {
  const signature = req.headers['x-webhook-signature'];
  const isValid = verifyWebhook(req.body, signature, YOUR_WEBHOOK_SECRET);

  if (!isValid) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  // Webhook'u işle
  console.log('Webhook received:', req.body);
  res.status(200).json({ received: true });
});
```

### Retry Policy

Webhook'unuz başarısız olursa (5xx hata veya timeout), SAİPATH otomatik olarak tekrar dener:

- 1. deneme: Hemen
- 2. deneme: 5 dakika sonra
- 3. deneme: 30 dakika sonra

3 deneme sonrası webhook devre dışı bırakılır ve size bildirim gönderilir.

---

## Code Examples

### JavaScript/Node.js

```javascript
const SAIPATH_API_KEY = 'sk_live_your_api_key';
const BASE_URL = 'https://your-project.supabase.co/functions/v1';

// List customers
async function listCustomers() {
  const response = await fetch(`${BASE_URL}/api-v1-customers?page=1&limit=10`, {
    headers: {
      'X-API-Key': SAIPATH_API_KEY
    }
  });

  const data = await response.json();
  return data;
}

// Create customer
async function createCustomer(customerData) {
  const response = await fetch(`${BASE_URL}/api-v1-customers`, {
    method: 'POST',
    headers: {
      'X-API-Key': SAIPATH_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(customerData)
  });

  const data = await response.json();
  return data;
}

// Create AI agent
async function createAgent(agentData) {
  const response = await fetch(`${BASE_URL}/api-v1-agents`, {
    method: 'POST',
    headers: {
      'X-API-Key': SAIPATH_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(agentData)
  });

  const data = await response.json();
  return data;
}

// Kullanım
listCustomers().then(console.log);
createCustomer({
  name: 'John Doe',
  email: 'john@example.com',
  company: 'Acme Corp'
}).then(console.log);
```

### Python

```python
import requests

SAIPATH_API_KEY = 'sk_live_your_api_key'
BASE_URL = 'https://your-project.supabase.co/functions/v1'

headers = {
    'X-API-Key': SAIPATH_API_KEY,
    'Content-Type': 'application/json'
}

# List customers
response = requests.get(
    f'{BASE_URL}/api-v1-customers',
    headers=headers,
    params={'page': 1, 'limit': 10}
)
customers = response.json()

# Create customer
customer_data = {
    'name': 'John Doe',
    'email': 'john@example.com',
    'company': 'Acme Corp'
}

response = requests.post(
    f'{BASE_URL}/api-v1-customers',
    headers=headers,
    json=customer_data
)
new_customer = response.json()

# Create AI agent
agent_data = {
    'name': 'Sales Assistant',
    'platform': 'vapi',
    'system_prompt': 'You are a helpful sales assistant.',
    'greeting_message': 'Hello! How can I help you?'
}

response = requests.post(
    f'{BASE_URL}/api-v1-agents',
    headers=headers,
    json=agent_data
)
new_agent = response.json()
```

### cURL

```bash
# List customers
curl -X GET \
  "https://your-project.supabase.co/functions/v1/api-v1-customers?page=1&limit=10" \
  -H "X-API-Key: sk_live_your_api_key"

# Create customer
curl -X POST \
  "https://your-project.supabase.co/functions/v1/api-v1-customers" \
  -H "X-API-Key: sk_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "company": "Acme Corp"
  }'

# Create AI agent
curl -X POST \
  "https://your-project.supabase.co/functions/v1/api-v1-agents" \
  -H "X-API-Key: sk_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sales Assistant",
    "platform": "vapi",
    "system_prompt": "You are a helpful sales assistant.",
    "greeting_message": "Hello! How can I help you?"
  }'
```

---

## Best Practices

1. **API Key Güvenliği**
   - API key'leri asla client-side kod'da saklamayın
   - Environment variable'lar kullanın
   - Key'leri düzenli olarak rotate edin
   - Her environment için farklı key kullanın (dev, staging, prod)

2. **Rate Limiting**
   - Exponential backoff stratejisi kullanın
   - Rate limit header'larını takip edin
   - Gerekirse birden fazla API key kullanın

3. **Error Handling**
   - Tüm hataları yakalayın ve logla yın
   - Retry mekanizması ekleyin
   - Kullanıcıya anlamlı hata mesajları gösterin

4. **Webhook Security**
   - Her zaman webhook signature'ını doğrulayın
   - HTTPS kullanın
   - İdempotent işlemler yapın (aynı webhook birden fazla gelebilir)

5. **Performance**
   - Pagination kullanın
   - Sadece ihtiyacınız olan alanları sorgulayın
   - Caching mekanizmaları kullanın
   - Batch işlemler için döngü yerine bulk API'leri kullanın (gelecekte)

---

## Support

API kullanımı hakkında sorularınız için:

- Email: support@saipath.com
- Documentation: https://docs.saipath.com
- Status Page: https://status.saipath.com

---

## Changelog

### v1.0.0 (Ocak 2024)
- İlk API sürümü yayınlandı
- Customers API eklendi
- AI Agents API eklendi
- Webhook sistemi eklendi
- Rate limiting eklendi
