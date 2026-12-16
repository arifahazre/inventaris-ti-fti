// Middleware untuk membatasi akses berdasarkan role ('Admin' atau 'User')
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.session || !req.session.user) {
      return res.redirect('/login');
    }

    if (!allowedRoles.includes(req.session.user.role)) {
      return res.status(403).render('errors/403', {
        title: 'Akses Ditolak (403)'
      });
    }

    return next();
  };
}

module.exports = requireRole;
