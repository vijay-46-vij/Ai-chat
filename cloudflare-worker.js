/**
 * Cloudflare Worker for AI Chat App Backend
 * This worker handles authentication and calls to Groq and FAL AI
 * 
 * SETUP:
 * 1. Create a Cloudflare Worker project
 * 2. Install Wrangler: npm install wrangler
 * 3. Create wrangler.toml with your API keys as secrets
 * 4. Deploy with: wrangler deploy
 */

// Wrangler.toml example:
/*
name = "ai-chat-worker"
main = "src/index.js"
compatibility_date = "2024-01-01"

[env.production]
vars = { API_URL = "https://your-worker-url.com" }

[[env.production.r2.buckets]]
binding = "BUCKET"
bucket_name = "ai-chat-bucket"
*/

// Store this in Wrangler secrets:
// wrangler secret put GROQ_API_KEY
// wrangler secret put FAL_API_KEY
// wrangler secret put ADMIN_TOKEN

const GROQ_API_URL = 'https://api.groq.com/openai/v1';
const FAL_API_URL = 'https://queue.fal.run';

// Simple in-memory user store (replace with D1 database in production)
const users = new Map();

// Add default admin user
users.set('admin@aichat.com', {
  id: 'admin-001',
  name: 'Admin',
  email: 'admin@aichat.com',
  password: 'YourSecureAdminPassword123!', // Change in production!
  role: 'admin'
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    // Handle CORS preflight
    if (method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      // Authentication Routes
      if (path === '/api/auth/register' && method === 'POST') {
        return await handleRegister(request, env, corsHeaders);
      }
      if (path === '/api/auth/login' && method === 'POST') {
        return await handleLogin(request, env, corsHeaders);
      }

      // Chat Routes
      if (path === '/api/chat/text' && method === 'POST') {
        return await handleTextGeneration(request, env, corsHeaders);
      }
      if (path === '/api/chat/image' && method === 'POST') {
        return await handleImageGeneration(request, env, corsHeaders);
      }
      if (path === '/api/chat/video' && method === 'POST') {
        return await handleVideoGeneration(request, env, corsHeaders);
      }

      return new Response(
        JSON.stringify({ error: 'Not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } catch (error) {
      console.error('Worker error:', error);
      return new Response(
        JSON.stringify({ error: error.message || 'Internal server error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  },
};

// Authentication Handlers
async function handleRegister(request, env, corsHeaders) {
  const { name, email, password } = await request.json();

  if (!name || !email || !password) {
    return new Response(
      JSON.stringify({ message: 'Missing required fields' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (users.has(email)) {
    return new Response(
      JSON.stringify({ message: 'User already exists' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const userId = 'user-' + Math.random().toString(36).substr(2, 9);
  users.set(email, { id: userId, name, email, password, role: 'user' });

  return new Response(
    JSON.stringify({ id: userId, name, email, message: 'User registered successfully' }),
    { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

async function handleLogin(request, env, corsHeaders) {
  const { email, password } = await request.json();

  if (!email || !password) {
    return new Response(
      JSON.stringify({ message: 'Missing email or password' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const user = users.get(email);

  if (!user || user.password !== password) {
    return new Response(
      JSON.stringify({ message: 'Invalid credentials' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  return new Response(
    JSON.stringify({ id: user.id, name: user.name, email: user.email, role: user.role }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

// Chat Handlers
async function handleTextGeneration(request, env, corsHeaders) {
  const { text, userId } = await request.json();

  if (!text || !userId) {
    return new Response(
      JSON.stringify({ error: 'Missing text or userId' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    const response = await fetch(`${GROQ_API_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'mixtral-8x7b-32768', // Fast Groq model
        messages: [{ role: 'user', content: text }],
        max_tokens: 1024,
        temperature: 0.7,
      }),
    });

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || 'No response generated';

    return new Response(
      JSON.stringify({ content, type: 'text' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Failed to generate text: ' + error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

async function handleImageGeneration(request, env, corsHeaders) {
  const { text, userId } = await request.json();

  if (!text || !userId) {
    return new Response(
      JSON.stringify({ error: 'Missing text or userId' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Submit job to FAL
    const submitResponse = await fetch(`${FAL_API_URL}/fal-ai/flux-pro`, {
      method: 'POST',
      headers: {
        'Authorization': `Key ${env.FAL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: text,
        image_size: 'landscape_4_3',
        num_inference_steps: 24,
        enable_safety_checker: true,
      }),
    });

    const jobData = await submitResponse.json();
    const requestId = jobData.request_id;

    // Poll for result (simplified - in production use webhooks)
    let result = null;
    for (let i = 0; i < 30; i++) {
      const statusResponse = await fetch(`${FAL_API_URL}/requests/${requestId}/status`, {
        headers: { 'Authorization': `Key ${env.FAL_API_KEY}` },
      });

      const statusData = await statusResponse.json();
      if (statusData.status === 'completed') {
        result = statusData.result;
        break;
      }

      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
    }

    if (!result) {
      throw new Error('Image generation timed out');
    }

    return new Response(
      JSON.stringify({
        imageUrl: result.images?.[0]?.url || result.image?.url,
        content: text,
        type: 'image'
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Failed to generate image: ' + error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

async function handleVideoGeneration(request, env, corsHeaders) {
  const formData = await request.formData();
  const prompt = formData.get('prompt');
  const imageFile = formData.get('image');
  const userId = formData.get('userId');

  if (!prompt || !imageFile || !userId) {
    return new Response(
      JSON.stringify({ error: 'Missing prompt, image, or userId' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Convert image to base64
    const arrayBuffer = await imageFile.arrayBuffer();
    const base64Image = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));

    // Submit video generation job to FAL
    const submitResponse = await fetch(`${FAL_API_URL}/fal-ai/minimax-video-01`, {
      method: 'POST',
      headers: {
        'Authorization': `Key ${env.FAL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: prompt,
        first_frame_image: {
          url: `data:image/png;base64,${base64Image}`,
        },
      }),
    });

    const jobData = await submitResponse.json();
    const requestId = jobData.request_id;

    // Poll for result
    let result = null;
    for (let i = 0; i < 60; i++) {
      const statusResponse = await fetch(`${FAL_API_URL}/requests/${requestId}/status`, {
        headers: { 'Authorization': `Key ${env.FAL_API_KEY}` },
      });

      const statusData = await statusResponse.json();
      if (statusData.status === 'completed') {
        result = statusData.result;
        break;
      }

      await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
    }

    if (!result) {
      throw new Error('Video generation timed out');
    }

    return new Response(
      JSON.stringify({
        videoUrl: result.video?.url || result.videos?.[0]?.url,
        content: prompt,
        type: 'video'
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Failed to generate video: ' + error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}
