import rateLimit from "express-rate-limit";

// Rate limit for registration (prevent spam accounts)
export const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 registrations per IP per hour
  message: { error: "Demasiados intentos de registro. Prueba más tarde." },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limit for login (prevent brute force)
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 attempts per IP
  message: { error: "Demasiados intentos fallidos. Espera 15 minutos." },
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
});

export const exerciseLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 180,
  message: { error: "Too many exercise media requests" },
  standardHeaders: true,
  legacyHeaders: false,
});
