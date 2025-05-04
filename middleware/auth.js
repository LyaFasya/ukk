const jwt = require(`jsonwebtoken`);
const secret = `mokleters`;

const authorize = (request, response, next) => {
  const authHeader = request.headers.authorization;

  if (authHeader) {
    const token = authHeader.split(" ")[1];

    try {
      /** verify token using jwt */
      const verifiedUser = jwt.verify(token, secret);

      // Simpan payload token di request untuk digunakan selanjutnya
      request.user = verifiedUser;

      // Lanjut ke controller
      next();

    } catch (err) {
      // Tangani error jika token tidak valid
      return response.status(401).json({
        success: false,
        auth: false,
        message: `Token tidak valid atau kadaluwarsa`,
        error: err.message
      });
    }

  } else {
    return response.status(401).json({
      success: false,
      auth: false,
      message: `Authorization token tidak ditemukan`
    });
  }
};

const checkRole = (allowedRoles) => {
  return (req, res, next) => {
    console.log("🔐 Checking role", {
      allowedRoles,
      currentUserRole: req.user.role,
      route: req.originalUrl
    });

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Access Denied: roles tidak diperbolehkan",
        requiredRoles: allowedRoles,
        userRole: req.user.role,
      });
    }

    next();
  };
};

module.exports = { authorize, checkRole };