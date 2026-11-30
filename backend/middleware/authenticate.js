const jwt = require('jsonwebtoken');

/**
 * authenticate — verifies the HttpOnly JWT cookie and attaches req.userId.
 * Returns 401 on missing / invalid / expired token.
 */
module.exports = function authenticate(req, res, next) {
    const token = req.cookies?.authToken;
    if (!token) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        req.userId = payload.userId;
        next();
    } catch {
        return res.status(401).json({ error: 'Invalid or expired session' });
    }
};
