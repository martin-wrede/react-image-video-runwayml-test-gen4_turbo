// --- START OF FILE ai.js (QUICK FIX) ---

export async function onRequest(context) {
  const { request, env } = context;
  
  // CORS and Method handling... (same as before)
  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } });
  }
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  try {
    const body = await request.json();
    const { prompt, action, taskId } = body;

    if (action === 'generate') {
      const config = {
        name: 'Gen-4 Turbo',
        body: {
          model: 'gen4_turbo', // <-- YOUR WORKING MODEL
          promptText: prompt || 'A cinematic shot with smooth camera movement',
          promptImage: 'https://martin-wrede.github.io/targetx-website/Home-01.jpg',
          seed: Math.floor(Math.random() * 4294967295),
          watermark: false,
          duration: 5,
          ratio: '1280:720' // <-- YOUR WORKING RATIO
        }
      };

      // --- THE MAIN CHANGE IS HERE ---
      // We are ONLY using the dev URL because we know it works for gen4_turbo.
      const apiUrl = 'https://api.dev.runwayml.com/v1/image_to_video';
      console.log(`Sending request to the confirmed working URL: ${apiUrl}`);

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${env.RUNWAYML_API_KEY}`,
          'X-Runway-Version': '2024-11-06',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(config.body),
      });

      const data = await response.json();
      console.log(`Response from ${apiUrl}:`, { status: response.status, data: data });

      if (!response.ok) {
        // If even the dev URL fails, throw a specific error.
        throw new Error(data.error || `API returned status ${response.status}`);
      }
      
      return new Response(JSON.stringify({ success: true, taskId: data.id, status: data.status }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });

    } else if (action === 'status') {
      if (!taskId) throw new Error('taskId is required for status check');

      // Also use the dev URL for status checks for consistency.
      const statusUrl = `https://api.dev.runwayml.com/v1/tasks/${taskId}`;
      const response = await fetch(statusUrl, {
        headers: {
          'Authorization': `Bearer ${env.RUNWAYML_API_KEY}`,
          'X-Runway-Version': '2024-11-06',
        },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(`Status check failed: ${data.error || response.statusText}`);

      return new Response(JSON.stringify({
        success: true,
        status: data.status,
        progress: data.progress,
        videoUrl: data.output?.[0] || null,
        failure: data.failure?.reason || null,
      }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    throw new Error('Invalid action provided');

  } catch (error) {
    console.error('Worker Error:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });
  }
}