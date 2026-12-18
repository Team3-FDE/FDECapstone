(function (PC) {
  'use strict';

  const { esc, icon, LOGO, shell, mount } = PC.ui;

  PC.pages.login = function (root) {
    const el = mount(root, `
      <div class="login">
        <form class="card login__card" novalidate>
          <div class="brand brand--lg">${LOGO}<span>PlayClay</span></div>
          <h1 class="login__title">Sign in</h1>
          <p class="muted">Sign in to view your leads.</p>
          <label class="field">
            <span class="field__label">Username</span>
            <input class="input" name="username" autocomplete="username" required autofocus>
          </label>
          <label class="field">
            <span class="field__label">Password</span>
            <input class="input" type="password" name="password" autocomplete="current-password" required>
          </label>
          <p class="form-error" role="alert" hidden></p>
          <button class="btn btn--primary btn--block" type="submit">Sign in</button>
          <p class="login__hint">
            Synthetic demo users: <code>demo.manager</code> or <code>asha.rep</code>,
            password <code>demo-only</code>.
          </p>
        </form>
      </div>`);

    const form = el.querySelector('form');
    const error = el.querySelector('.form-error');
    const usernameInput = form.querySelector('input[name="username"]');
    const passwordInput = form.querySelector('input[name="password"]');

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const username = usernameInput.value;
      const password = passwordInput.value;
      if (!username.trim() || !password) {
        error.textContent = 'Enter your username and password.';
        error.hidden = false;
        return;
      }
      if (!PC.auth.login(username, password)) {
        error.textContent = 'Incorrect username or password.';
        error.hidden = false;
        passwordInput.value = '';
        passwordInput.focus();
        return;
      }
      PC.navigate('/leads');
    });
  };

  PC.pages.notFound = function (root, params, user) {
    const body = `
      <section class="card placeholder">
        <h1>Page not found</h1>
        <p class="muted">This page does not exist or you do not have access to it.</p>
        <a class="btn btn--secondary" href="#/leads">Back to leads</a>
      </section>`;
    mount(root, user ? shell(user, body) : `<main class="main">${body}</main>`);
  };
})(window.PlayClay);
