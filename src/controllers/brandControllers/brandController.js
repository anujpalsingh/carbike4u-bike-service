import Brand from "../../models/brand/Brand.js";
import {
  handleResponse,
  moveImagesFromTemp,
  createSlug,
  getS3KeyFromUrl,
  // safeDeleteS3Object,
} from "../../utils/helper.js";
import mongoose from "mongoose";

export const addBrand = async (req, res) => {
  try {
    const { brandName, brandIcon: brandKey } = await req.body;

    const slug = createSlug(brandName);

    const passArray = [];
    passArray.push(brandKey);
    const { movedKeys, failedKeys } = await moveImagesFromTemp(
      passArray,
      "brand/"
    );

    let key;
    if (movedKeys.length > 0) {
      key = movedKeys[0];
    }
    if (failedKeys.length > 0) {
      key = "";
    }

    if (!brandName || !slug) {
      return handleResponse(res, 400, "All fields are required", false);
    }

    const brand = await Brand.findOne({ slug: slug });

    if (brand) {
      return handleResponse(res, 400, "Brand already exists", false);
    }

    const newBrand = await Brand.create({
      slug: slug,
      brandName,
      brandIcon: key,
    });

    if (!newBrand) {
      return handleResponse(
        res,
        400,
        "Could not add the brand, please try again",
        false
      );
    }

    return handleResponse(res, 201, "New Brand Added Successfully", true, {
      data: newBrand,
    });
  } catch (err) {
    console.log("Error while adding bike brand!", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const updateBrand = async (req, res) => {
  try {
    const id = req.params.id;
    const { brandName, brandIcon: brandKey } = req.body;

    const brand = await Brand.findById(id);
    if (!brand) {
      return handleResponse(res, 404, "Brand not found", false);
    }

    let key = "";

    if (brandKey === "") {
      key = "";
    } else if (brandKey.split("/")[0] === "temp") {
      const { movedKeys } = await moveImagesFromTemp([brandKey], "brands/");
      key = movedKeys.length > 0 ? movedKeys[0] : "";
    } else {
      key = await getS3KeyFromUrl(brandKey);
    }

    const payload = {};
    if (brandName) payload.brandName = brandName;
    if (key) payload.brandIcon = key;

    const updatedBrand = await Brand.findOneAndUpdate({ _id: id }, payload, {
      new: true,
    });

    if (!updatedBrand) {
      return handleResponse(res, 404, "Brand not found", false);
    }

    return handleResponse(res, 200, "Brand updated successfully", true, {
      data: updatedBrand,
    });
  } catch (error) {
    console.log("Error", error);
    return handleResponse(res, 500);
  }
};

export const deleteBrand = async (req, res) => {
  try {
    const id = req.params.id;

    const brand = await Brand.findById(id);

    if (!brand) {
      return handleResponse(res, 404, "Brand not found", false);
    }

    // if (brand.brandIcon) {
    //   await safeDeleteS3Object(brand.brandIcon);
    // }

    await Brand.deleteOne({ _id: id });

    return handleResponse(res, 200, "Brand deleted successfully", true);
  } catch (error) {
    console.log("Error", error);
    return handleResponse(res, 500);
  }
};

export const getAllBrand = async (req, res) => {
  try {
    const brandData = await Brand.find({});
    if (!brandData.length) {
      return handleResponse(res, 200, "No brand data found!", true, {
        data: [],
      });
    }
    Promise.all(
      brandData.map(async (brand) => {
        brand.brandIcon = await safeGetPresignedUrl(brand.brandIcon);
      })
    );
    return handleResponse(res, 200, "Brands fetched successfully.", true, {
      data: brandData,
    });
  } catch (err) {
    console.log("Error while getting All Brand!", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const getBrandWithId = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return handleResponse(res, 400, "Please provide a valid brandId!", false);
    }
    const brand = await Brand.findById(id);
    if (!brand) {
      return handleResponse(res, 404, "Not Found!", false);
    }
    brand.brandIcon = await safeGetPresignedUrl(brand.brandIcon);
    return handleResponse(res, 200, "Successfully get the brand.", true, {
      data: brand,
    });
  } catch (err) {
    console.log("Error while fetching brand with id! ", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};
