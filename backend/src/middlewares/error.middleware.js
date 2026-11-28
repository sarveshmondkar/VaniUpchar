import { ZodError } from "zod";
import { Prisma } from "@prisma/client";

// Must be registered after all routes — Express only routes to
// error middleware (4-arg signature) when something calls next(error).
export function errorHandler(err, req, res, next) {
  // Validation errors are client mistakes (400), not server faults.
  if (!(err instanceof ZodError) && (!err.isApiError || err.statusCode >= 500)) {
    // eslint-disable-next-line no-console
    console.error(err);
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: err.errors.map((e) => ({
        field: e.path.join("."),
        message: e.message,
      })),
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: `Duplicate value for unique field: ${err.meta?.target || "unknown"}`,
      });
    }
    if (err.code === "P2025") {
      return res.status(404).json({ success: false, message: "Record not found" });
    }
    // appointments_no_overlap: a concurrent booking took the same slot after our clash check passed.
    if (err.meta?.driverAdapterError?.cause?.originalCode === "23P01") {
      return res.status(409).json({ success: false, message: "Can't book: the therapist already has an appointment at that time" });
    }
    return res.status(500).json({ success: false, message: "Database request error" });
  }

  if (err.isApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err instanceof Error) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Something went wrong",
    });
  }

  return res.status(500).json({ success: false, message: "Internal server error" });
}

export function notFoundHandler(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}
