import crypto from "crypto";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { CopyObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { s3Client, safeDeleteS3Object } from "./s3.js";
import mongoose from "mongoose";

const BUCKET =
  process.env.NODE_ENV === "DEV"
    ? process.env.AWS_BUCKET_NAME_DEV
    : process.env.AWS_BUCKET_NAME;

export const handleServerErrors = (res, msg = "Internal Server Error") => {
  res.status(500).json({ message: msg, success: false });
};

export const handleResponse = (res, status, msg, success, payload = {}) => {
  if (status === 500) {
    return handleServerErrors(res, msg);
  }

  if (payload?.data) {
    return res
      .status(status)
      .json({ message: msg, success, data: payload.data });
  } else {
    return res.status(status).json({ message: msg, success });
  }
};

export const generateOtp = (length = 6) => {
  const max = 10 ** length;

  const n = crypto.randomInt(0, max);
  return n.toString().padStart(length, "0");
};

export const generateJwtToken = (payload, expiration = "10h") => {
  const token = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: expiration,
  });

  return token;
};

//TODO: move to a new middlewares folder
export const validateData = (schema) => {
  return (req, res, next) => {
    try {
      const { error, value } = schema.validate(req.body, {
        abortEarly: false,
        allowUnknown: true,
        stripUnknown: true,
      });

      if (error) {
        const message = error.details
          .map((detail) => detail.message.replace(/["]/g, ""))
          .join(", ");

        return handleResponse(res, 400, message, false);
      }

      req.body = value;
      next();
    } catch (err) {
      console.error("Joi validation error:", err);
      return handleResponse(res, 500, "Internal server error");
    }
  };
};

export const hashPassword = async (password, saltRounds = 10) => {
  return await bcrypt.hash(password, saltRounds);
};

export const comparePassword = async (password, hashedPassword) => {
  if (!hashedPassword || !password) return false;
  return await bcrypt.compare(password, hashedPassword);
};

export const moveImagesFromTemp = async (imageKeys = [], destinationFolder) => {
  const movedKeys = [];
  const failedKeys = [];
  for (const tempKey of imageKeys) {
    try {
      const fileName = tempKey.split("/").pop();
      const destinationKey = `${destinationFolder}/${fileName}`;

      await s3Client.send(
        new CopyObjectCommand({
          Bucket: BUCKET,
          CopySource: `${BUCKET}/${tempKey}`,
          Key: destinationKey,
        })
      );

      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: BUCKET,
          Key: tempKey,
        })
      );

      movedKeys.push(destinationKey);
    } catch (err) {
      console.error("Error moving image:", tempKey, err.message);
      failedKeys.push(tempKey);
    }
  }
  return { movedKeys, failedKeys };
};

export const deleteImages = async (imagesKeys = []) => {
  if (imagesKeys.length === 0) return;

  try {
    await Promise.all(imagesKeys.map((key) => safeDeleteS3Object(key)));
  } catch (err) {
    console.error("Error while deleting array of images!", err);
  }
};

export const seperateArray = async (mainArray) => {
  const firstArray = [];
  const secondArray = [];

  mainArray.forEach((key) => {
    const start = key.split("/")[0];
    if (start === "temp") {
      firstArray.push(key);
    } else {
      secondArray.push(key);
    }
  });

  return [firstArray, secondArray];
};

export const getS3KeyFromUrl = async (s3Url) => {
  const bucketName =
    process.env.NODE_ENV === "DEV"
      ? process.env.AWS_BUCKET_NAME_DEV
      : process.env.AWS_BUCKET_NAME;
  if (!s3Url) return "";
  try {
    const url = new URL(s3Url);
    let key = url.pathname;
    if (key.startsWith("/")) key = key.slice(1);

    const host = url.hostname;
    if (host.includes(bucketName)) {
      return key;
    }

    return key;
  } catch (err) {
    console.error("Invalid URL passed to getS3KeyFromUrl", s3Url, err);
    return "";
  }
};

export const getUrlToKeyArray = async (UrlArray) => {
  return await Promise.all(UrlArray.map((url) => getS3KeyFromUrl(url)));
};

export const checkValidIdOrNot = async (id, res) => {
  const result = mongoose.Types.ObjectId.isValid(id);
  if (!result) {
    return handleResponse(res, 400, "Provided id is not valid!", false);
  }
  return true;
};

export const createSlug = (str) => {
  if (!str) return "";

  return (
    str
      .toString()
      .trim()
      .toLowerCase()
      // replace spaces and underscores with hyphens
      .replace(/[\s_]+/g, "-")
      // remove all non-alphanumeric and non-hyphen characters
      .replace(/[^a-z0-9-]/g, "")
      // replace multiple hyphens with a single one
      .replace(/-+/g, "-")
      // remove hyphens from start and end
      .replace(/^-+|-+$/g, "")
  );
};

export const updateBikeSpecs = (bike, variant) => {
  const {
    price,
    fuelType,
    transmission,
    mileage,
    engineDisplacement,
    power,
    torque,
    driveType,
    groundClearance,
  } = variant;

  if (price !== undefined) {
    if (!bike.priceRange) {
      bike.priceRange = { min: price, max: price };
    } else {
      if (price < bike.priceRange.min) bike.priceRange.min = price;
      if (price > bike.priceRange.max) bike.priceRange.max = price;
    }
  }

  if (fuelType) {
    if (!Array.isArray(bike.fuelType)) bike.fuelType = [];
    if (!bike.fuelType.includes(fuelType)) {
      bike.fuelType.push(fuelType);
    }
  }

  if (transmission) {
    if (!Array.isArray(bike.transmission)) bike.transmission = [];
    if (!bike.transmission.includes(transmission)) {
      bike.transmission.push(transmission);
    }
  }

  if (mileage !== undefined) {
    if (!bike.mileage) {
      bike.mileage = { min: mileage, max: mileage };
    } else {
      if (mileage < bike.mileage.min) bike.mileage.min = mileage;
      if (mileage > bike.mileage.max) bike.mileage.max = mileage;
    }
  }

  if (engineDisplacement !== undefined) {
    if (!bike.engineDisplacement) {
      bike.engineDisplacement = {
        min: engineDisplacement,
        max: engineDisplacement,
      };
    } else {
      if (engineDisplacement < bike.engineDisplacement.min) {
        bike.engineDisplacement.min = engineDisplacement;
      }

      if (engineDisplacement > bike.engineDisplacement.max) {
        bike.engineDisplacement.max = engineDisplacement;
      }
    }
  }

  if (power !== undefined) {
    if (!bike.power) {
      bike.power = { min: power, max: power };
    } else {
      if (power < bike.power.min) bike.power.min = power;
      if (power > bike.power.max) bike.power.max = power;
    }
  }

  if (torque !== undefined) {
    if (!bike.torque) {
      bike.torque = { min: torque, max: torque };
    } else {
      if (torque < bike.torque.min) bike.torque.min = torque;
      if (torque > bike.torque.max) bike.torque.max = torque;
    }
  }

  if (driveType) {
    if (!Array.isArray(bike.driveType)) bike.driveType = [];
    if (!bike.driveType.includes(driveType)) {
      bike.driveType.push(driveType);
    }
  }

  if (groundClearance !== undefined) {
    if (!bike.groundClearance) {
      bike.groundClearance = { min: groundClearance, max: groundClearance };
    } else {
      if (groundClearance < bike.groundClearance.min) {
        bike.groundClearance.min = groundClearance;
      }
      if (groundClearance > bike.groundClearance.max) {
        bike.groundClearance.max = groundClearance;
      }
    }
  }
};

export const basicBikeSelectionPipeline = ({ before = [], after = [] } = {}) => {
  const pipeline = [
    ...before,
    {
      $lookup: {
        from: "brands",
        localField: "brandId",
        foreignField: "_id",
        as: "brand",
      },
    },
    {
      $unwind: {
        path: "$brand",
      },
    },
    {
      $project: {
        "brand.brandIcon": 0,
        "brand.__v": 0,
        "brand.updatedAt": 0,
        "brand.createdAt": 0,
        brandId: 0,
        interiorImages: 0,
        exteriorImages: 0,
        __v: 0,
        updatedAt: 0,
        createdAt: 0,
      },
    },
    ...after,
  ];

  return pipeline;
};

