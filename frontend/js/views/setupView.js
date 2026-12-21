/** Mostrado enquanto o config.js não tiver os dados do Supabase. */
export function setupView(app) {
  app.innerHTML = `
    <section class="card stack" style="margin-top:20px">
      <h1 style="font-size:1.3rem">⚙️ Falta configurar o Supabase</h1>
      <p class="muted">Abra <strong>frontend/js/config.js</strong> e preencha
        <code>SUPABASE_URL</code> e <code>SUPABASE_KEY</code> (chave pública).
        O passo a passo está no arquivo <strong>GUIA-SUPABASE.md</strong>.</p>
    </section>`;
}
