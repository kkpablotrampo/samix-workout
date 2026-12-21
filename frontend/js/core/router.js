/**
 * Roteador por hash (#/rota). Rotas no formato '/workout/:id'.
 * `guard(route)` pode retornar um caminho de redirecionamento (ex.: '/login').
 */
export function createRouter(routes, { onChange, guard } = {}) {
  const compiled = routes.map((r) => {
    const keys = [];
    const regex = new RegExp(
      '^' + r.path.replace(/:([a-zA-Z]+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '/?$',
    );
    return { ...r, keys, regex };
  });

  async function resolve() {
    const path = window.location.hash.replace(/^#/, '') || '/';
    for (const route of compiled) {
      const m = path.match(route.regex);
      if (!m) continue;
      const redirect = guard?.(route, path);
      if (typeof redirect === 'string') {
        window.location.hash = `#${redirect}`;
        return;
      }
      const params = {};
      route.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      onChange?.(route);
      return route.view(params);
    }
    window.location.hash = '#/';
  }

  window.addEventListener('hashchange', resolve);
  return { start: resolve, navigate: (p) => (window.location.hash = `#${p}`) };
}
