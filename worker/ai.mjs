// طبقة AI اختيارية — Cloudflare Workers AI (خطة مجانية). مش مفعّلة في النسخة المنشورة.
// التشغيل: wrangler deploy (محتاج حساب Cloudflare مجاني + تفعيل Workers AI).
export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('POST { product } only', { status: 405 });
    const { name, cost, suggested, why } = await request.json();
    const prompt = `اكتب بالعربي المصري جملتين: زاوية إعلان قصيرة لمنتج «${name}» سعر جمله ${cost} جنيه وبيتباع ${suggested}. السبب: ${why}`;
    const out = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', { prompt, max_tokens: 200 });
    return Response.json({ text: out.response });
  }
};
