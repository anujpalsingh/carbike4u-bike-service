import jwt from "jsonwebtoken";
import { handleResponse } from "../utils/helper.js";

export const verifyUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return handleResponse(res, 401, "Unauthorized!", false);
    }
    const token = authHeader.split(" ")[1];

    const decoded = await jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role !== "ADMIN" && decoded.role != "DEALER") {
      return handleResponse(
        res,
        403,
        "Only admin and dealer can perform this action!",
        false
      );
    }
    const userId = decoded._id;
    req.user = decoded;
    req.user.token = token;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return handleResponse(
        res,
        401,
        "Token expired, please login again!",
        false
      );
    }
    console.log("Error while verifying User! ", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};

