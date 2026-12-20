(async () => {
  const entry = document.getElementById('member-entry');
  const work = document.getElementById('member-workspace');
  const status = document.getElementById('member-status');
  const backend = window.DeMovementBackend;
  const showEntry = text => { work.hidden = true; entry.hidden = false; status.textContent = text; };
  const load = src => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.onload = resolve;
    script.onerror = reject;
    script.src = src;
    document.body.append(script);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) { showEntry('Checking your sign-in…'); location.reload(); }
  });
  try {
    if (backend?.mode !== 'supabase') return showEntry('Member sign-in is unavailable right now. The community sessions are still open.');
    backend.client.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') showEntry('Sign in to open your member training.');
    });
    if (!await backend.session()) return showEntry('Sign in to open your member training.');
    const profile = await backend.me();
    if (profile?.account_status !== 'active') return showEntry('This account does not have active member access. Check your account to continue.');
    await load('app.js');
    await load('market-ready.js?v=hero-20261217');
    if (!await backend.session()) return showEntry('Sign in to open your member training.');
    entry.hidden = true;
    work.hidden = false;
  } catch {
    showEntry('Couldn’t verify member access. Try sign-in again or use Community Training.');
  }
})();
