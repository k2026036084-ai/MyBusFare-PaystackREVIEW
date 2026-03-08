(function () {
  const roles = {
    admin: { email: 'admin@mybusfare.app', password: 'Admin@2026', href: '/admin/dashboard.html' },
    operator: { email: 'operator@citylink.co.za', password: 'Operator@2026', href: '/operator/dashboard.html' },
    association: { email: 'association@transportunion.africa', password: 'Association@2026', href: '/assoc/dashboard.html' },
    driver: { email: 'driver@citylink.co.za', password: 'Driver@2026', href: '/driver/scan.html' }
  };

  window.MyBusFareDemo = {
    roles,
    login(role, email, password) {
      const r = roles[role];
      if (!r) return { ok: false, message: 'Unknown role.' };
      const emailOk = email.trim().toLowerCase() === r.email.toLowerCase();
      const passOk = password === r.password;
      if (emailOk && passOk) {
        localStorage.setItem('mbf_demo_role', role);
        localStorage.setItem('mbf_demo_user', r.email);
        return { ok: true, href: r.href };
      }
      return { ok: false, message: 'Use the review credentials shown on the page.' };
    },
    requireRole(role) {
      const current = localStorage.getItem('mbf_demo_role');
      if (current !== role) {
        window.location.href = role === 'admin' ? '/admin/login.html' : role === 'operator' ? '/operator/login.html' : role === 'association' ? '/assoc/login.html' : '/driver/login.html';
      }
    },
    logout() {
      localStorage.removeItem('mbf_demo_role');
      localStorage.removeItem('mbf_demo_user');
      window.location.href = '/';
    }
  };

  document.querySelectorAll('[data-login-role]').forEach(form => {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const role = form.getAttribute('data-login-role');
      const email = form.querySelector('input[name=email]').value;
      const password = form.querySelector('input[name=password]').value;
      const result = window.MyBusFareDemo.login(role, email, password);
      const msg = form.querySelector('[data-form-message]');
      if (result.ok) {
        if (msg) msg.textContent = 'Access granted. Redirecting...';
        window.location.href = result.href;
      } else if (msg) {
        msg.textContent = result.message;
      }
    });
  });

  document.querySelectorAll('[data-logout]').forEach(btn => btn.addEventListener('click', e => {
    e.preventDefault();
    window.MyBusFareDemo.logout();
  }));
})();
