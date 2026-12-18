// Client-side stand-in for AuthService (design.md §4) so the screens can be
// exercised locally. Real sign-in and route guards are enforced server-side (T-02).
(function (PC) {
  'use strict';

  const SESSION_KEY = 'playclay.session.userId';

  const toPublic = (user) => user && { id: user.id, username: user.username, name: user.name, role: user.role };

  PC.auth = {
    login(username, password) {
      const user = PC.data.findUserByCredentials(String(username).trim().toLowerCase(), password);
      if (!user) return null;
      sessionStorage.setItem(SESSION_KEY, user.id);
      return toPublic(user);
    },

    logout() {
      sessionStorage.removeItem(SESSION_KEY);
      PC.state.leadOrder = null;
    },

    currentUser() {
      const id = sessionStorage.getItem(SESSION_KEY);
      return id ? toPublic(PC.data.getUser(id)) : null;
    },

    // Placeholder rule until OQ-7 / OQ-9 are answered: any signed-in user may view every lead.
    canView(user, lead) {
      return !!user && !!lead;
    },

    // Placeholder until OQ-7: any signed-in user may accept or dismiss.
    canAct(user, lead) {
      return PC.auth.canView(user, lead);
    },
  };
})(window.PlayClay);
