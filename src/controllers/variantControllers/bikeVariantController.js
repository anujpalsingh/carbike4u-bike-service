import BikeVariant from "../../models/variant/Variant.js";
import {
  handleResponse,
  checkValidIdOrNot,
  getUrlToKeyArray,
  moveImagesFromTemp,
  deleteImages,
  seperateArray,
  createSlug,
  // updatePriceRange,
  updateBikeSpecs,
} from "../../utils/helper.js";
// import {
//   publishVariantCreated,
//   publishVariantDeleted,
//   publishVariantUpdate,
// } from "../../events/publish/carPublish.js";
import { safeGetPresignedUrl } from "../../utils/s3.js";
import mongoose from "mongoose";
import Bike from "../../models/bike/Bike.js";
import { publishVariantCreated } from "../../events/publish/bikePublisher.js";

export const addVariant = async (req, res) => {
  try {
    const {
      modelId,
      brandId,
      name,
      price,
      //   interiorImages = [],
      exteriorImages = [],
      mainImages = [],
      safetyFeatures,
      keySpecifications = {},
      isSpecialEdition,
      launchDate,
      evDetails = {},
      fuelEconomy = {},
      description,
      bikeFaqs = [],
    } = req.body;

    if (!modelId || !mongoose.Types.ObjectId.isValid(modelId)) {
      handleResponse(res, 400, "Please provide valid modelId!", false);
    }

    const color = req.body.colours || [];

    const [mainResult, interiorResult, exteriorResult] = await Promise.all([
      moveImagesFromTemp(mainImages, "bikes/main"),
      //   moveImagesFromTemp(interiorImages, "bikes/interior"),
      moveImagesFromTemp(exteriorImages, "bikes/exterior"),
    ]);

    const colorImages = color.map((c) => c.img).filter(Boolean); // only non-empty images
    const { movedKeys: colorMovedKeys = [], failedKeys: colorFailedKeys = [] } =
      await moveImagesFromTemp(colorImages, "cars/colors");

    let movedIndex = 0;
    const updatedColors = color.map((color) => {
      // Only update temp images that actually moved
      if (!color.img || !color.img.startsWith("temp")) return color;
      const newImgKey = colorMovedKeys[movedIndex++];
      if (!newImgKey) {
        // Move failed, skip updating
        return color;
      }
      return { ...color, img: newImgKey };
    });

    const slug = createSlug(name);

    const createVariant = {
      modelId,
      brandId,
      name,
      slug,
      price,
      safetyFeatures,
      keySpecifications,
      isSpecialEdition,
      launchDate,
      evDetails,
      fuelEconomy,
      colours: updatedColors || [],
      mainImages: mainResult?.movedKeys || [],
      //   interiorImages: interiorResult.movedKeys,
      exteriorImages: exteriorResult?.movedKeys || [],
      description,
      bikeFaqs,
    };

    const bike = await Bike.findById(modelId);
    if (!bike) {
      return handleResponse(
        res,
        400,
        "Bike with this modelId is not available!",
        false
      );
    }
    const updateBikeFields = {
      price: price,
      fuelType: keySpecifications.fuelType,
      transmission: keySpecifications.transmission,
      mileage: keySpecifications.mileage,
      engineDisplacement: keySpecifications.engineDisplacement,
      power: keySpecifications.maxPower,
      torque: keySpecifications.maxTorque,
      driveType: keySpecifications.driveType,
      groundClearance: keySpecifications.groundClearance,
    };

    updateBikeSpecs(bike, updateBikeFields);
    await bike.save();

    const variant = await BikeVariant.create(createVariant);
    
    if (variant) {
      publishVariantCreated(variant).catch((err) => {
        console.error("Failed to publish event:", err);
      });
    }

    return handleResponse(
      res,
      201,
      "Bike variant added successfully!",
      true,
      { data: variant },
      false
    );
  } catch (err) {
    console.error("Error while adding bike variant : ", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const updateVariant = async (req, res) => {
  const { variantId } = req.params;
  if (!variantId || !mongoose.Types.ObjectId.isValid(variantId)) {
    return handleResponse(res, 400, "Provide a valid VaraintId!", false);
  }
  const {
    modelId,
    brandId,
    name,
    slug,
    price,
    safetyFeatures,
    keySpecifications = {},
    // editionName,
    isSpecialEdition,
    launchDate,
    evDetails = {},
    fuelEconomy = {},
    description,
    carFaqs = [],
  } = req.body;
  try {
    const existingVariant = await BikeVariant.findById(variantId);
    if (!existingVariant) {
      return handleResponse(res, 404, "Not found!", false);
    }

    const bike = await Bike.findById(existingVariant.modelId);
    if (!bike) {
      return handleResponse(
        res,
        404,
        "Can't update the carVariant as Bike is not exists.",
        false
      );
    }

    const updateBikeFields = {
      price: price,
      fuelType: keySpecifications.fuelType,
      transmission: keySpecifications.transmission,
      mileage: keySpecifications.mileage,
      engineDisplacement: keySpecifications.engineDisplacement,
      power: keySpecifications.maxPower,
      torque: keySpecifications.maxTorque,
      driveType: keySpecifications.driveType,
      groundClearance: keySpecifications.groundClearance,
    };

    updateBikeSpecs(bike, updateBikeFields);

    await bike.save();

    const mainImages = req.body.mainImages || [];
    // const interiorImages = req.body.interiorImages || [];
    const exteriorImages = req.body.exteriorImages || [];

    const [movedMainImages, keepMainImages] = await seperateArray(mainImages);
    // const [movedInteriorImages, keepInteriorImages] = await seperateArray(
    //   interiorImages
    // );
    const [movedExteriorImages, keepExteriorImages] = await seperateArray(
      exteriorImages
    );

    const mainResult = await moveImagesFromTemp(movedMainImages, "bikes/main");
    // const mainInterior = await moveImagesFromTemp(
    //   movedInteriorImages,
    //   "bikes/interior"
    // );
    const mainExterior = await moveImagesFromTemp(
      movedExteriorImages,
      "bikes/exterior"
    );

    const keepMainImagesKey = await getUrlToKeyArray(keepMainImages);
    // const keepInteriorImagesKey = await getUrlToKeyArray(keepInteriorImages);
    const keepExteriorImagesKey = await getUrlToKeyArray(keepExteriorImages);

    // merge old + new images
    const updatedMainImages = [
      ...existingVariant.mainImages.filter((img) =>
        keepMainImagesKey.includes(img)
      ), // keep old images that were not removed
      ...mainResult.movedKeys, // add new images
    ];

    // const updatedInteriorImages = [
    //   ...existingVariant.interiorImages.filter((img) =>
    //     keepInteriorImagesKey.includes(img)
    //   ),
    //   ...mainInterior.movedKeys,
    // ];

    const updatedExteriorImages = [
      ...existingVariant.exteriorImages.filter((img) =>
        keepExteriorImagesKey.includes(img)
      ),
      ...mainExterior.movedKeys,
    ];

    const deleteMainImages = existingVariant?.mainImages.filter(
      (img) => !keepMainImagesKey.includes(img)
    );
    // const deleteInteriorImages = existingVariant?.interiorImages.filter(
    //   (img) => !keepInteriorImagesKey.includes(img)
    // );
    const deleteExteriorImages = existingVariant?.exteriorImages.filter(
      (img) => !keepExteriorImagesKey.includes(img)
    );

    const newColours = req.body.colours || [];
    const colorImages = newColours.map((c) => c.img).filter(Boolean);
    const [movedColours, keepColours] = await seperateArray(colorImages);

    const { movedKeys: movedColorKeys = [], failedKeys } =
      await moveImagesFromTemp(movedColours, "bikes/colors");

    const keepColoursKey = await getUrlToKeyArray(keepColours);

    // const remainingColours = existingVariant.colours.filter((oldColor) =>
    //   keepColoursKey.some((rem) => rem === oldColor.img)
    // );

    const deleteColours = existingVariant?.colours.filter(
      (color) => !keepColoursKey.some((rem) => rem === color.img)
    );

    let movedIndex = 0;
    let keptIndex = 0;
    const processedNewColours = newColours.map((color) => {
      if (!color.img) return color;
      // only replace if it was from temp/
      if (color.img.startsWith("temp/")) {
        const newImgKey = movedColorKeys[movedIndex++] || color.img;
        return { ...color, img: newImgKey };
      } else {
        return {
          ...color,
          img: keepColoursKey[keptIndex++],
        };
      }
    });

    const updatedColours = [...processedNewColours];

    if (deleteColours.length) await deleteImages(deleteColours);
    if (deleteMainImages.length) await deleteImages(deleteMainImages);
    // if (deleteInteriorImages.length) await deleteImages(deleteInteriorImages);
    if (deleteExteriorImages.length) await deleteImages(deleteExteriorImages);

    const updateVariant = {
      modelId,
      brandId,
      name,
      slug,
      price,
      safetyFeatures,
      keySpecifications,
      isSpecialEdition,
      launchDate: launchDate ? launchDate : existingVariant?.launchDate,
      evDetails,
      fuelEconomy,
      colours: updatedColours || [],
      mainImages: updatedMainImages || [],
      //   interiorImages: updatedInteriorImages || [],
      exteriorImages: updatedExteriorImages || [],
      description,
      carFaqs,
    };

    const updatedVariant = await BikeVariant.findByIdAndUpdate(
      variantId,
      { $set: updateVariant },
      { new: true }
    );
    // publishVariantUpdate(updatedVariant);
    return handleResponse(res, 200, "Successfully updated the variant.", true, {
      data: updatedVariant,
    });
  } catch (err) {
    console.error("Error while updating Variant!", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const deleteVariant = async (req, res) => {
  const { variantId } = req.params;
  await checkValidIdOrNot(res, variantId);
  try {
    const variant = await BikeVariant.findByIdAndDelete(variantId);
    if (!variant) {
      return handleResponse(res, 404, "variant not found to delete!", false);
    }
    // const interiorImages = variant.interiorImages || [];
    const exteriorImages = variant.exteriorImages || [];
    const mainImages = variant.mainImages || [];
    const colorImages = (variant.colours || [])
      .map((c) => c.img)
      .filter(Boolean);

    // delete all in parallel for speed
    await Promise.all([
      //   deleteImages(interiorImages),
      deleteImages(exteriorImages),
      deleteImages(mainImages),
      deleteImages(colorImages),
    ]);
    publishVariantDeleted(variant);

    return handleResponse(
      res,
      200,
      "Successfully deleted bike variant!",
      false
    );
  } catch (err) {
    console.error("Error while deleting the bike Varaint!", err);
    handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const getVariant = async (req, res) => {
  const { variantId } = req.params;
  if (!variantId || !mongoose.Types.ObjectId.isValid(variantId)) {
    return handleResponse(res, 400, "Please provide a valid variantId!", false);
  }
  try {
    let variant = await BikeVariant.findById(variantId);
    if (!variant) {
      return handleResponse(res, 400, "Variant not found with this Id!", false);
    } else {
      const variantObj = variant.toObject();
      //   if (variantObj.interiorImages.length > 0) {
      //     for (let i = 0; i < variantObj.interiorImages.length; i++) {
      //       variantObj.interiorImages[i] = await safeGetPresignedUrl(
      //         variantObj.interiorImages[i]
      //       );
      //     }
      //   }
      if (variantObj.exteriorImages.length > 0) {
        for (let i = 0; i < variantObj.exteriorImages.length; i++) {
          variantObj.exteriorImages[i] = await safeGetPresignedUrl(
            variantObj.exteriorImages[i]
          );
        }
      }
      if (variantObj.mainImages.length > 0) {
        for (let i = 0; i < variantObj.mainImages.length; i++) {
          variantObj.mainImages[i] = await safeGetPresignedUrl(
            variantObj.mainImages[i]
          );
        }
      }
      if (variantObj.colours.length > 0) {
        for (let i = 0; i < variantObj.colours.length; i++) {
          variantObj.colours[i].img = await safeGetPresignedUrl(
            variantObj.colours[i].img
          );
        }
      }
      variant = variantObj;
    }

    //do the image thing here.
    handleResponse(res, 200, "Successfully fetched bike Variant.", true, {
      data: variant,
    });
  } catch (err) {
    console.error("Error while getting bike Variant! ", err);
    handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const getVariantsByBikeId = async (req, res) => {
  const { bikeId } = req.params;
  if (!bikeId || !mongoose.Types.ObjectId.isValid(bikeId)) {
    return handleResponse(res, 400, "please provide a valid bikeId!", false);
  }

  try {
    const pipeline = [
      {
        $match: {
          _id: new mongoose.Types.ObjectId(bikeId),
        },
      },
      {
        $lookup: {
          from: "brands",
          localField: "brandId",
          foreignField: "_id",
          as: "brand",
        },
      },
      {
        $unwind: "$brand",
      },
      {
        $project: {
          _id: 1,
          modelName: 1,
          brand: 1,
        },
      },
    ];

    const bikeModel = await Bike.aggregate(pipeline);

    if (!bikeModel[0]) {
      return handleResponse(res, 404, "Bike not found", false);
    }

    bikeModel[0].brand.brandIcon = await safeGetPresignedUrl(
      bikeModel?.[0]?.brand?.brandIcon
    );

    let variants = await BikeVariant.find({ modelId: bikeId });
    if (!variants?.length) {
      return handleResponse(
        res,
        200,
        "No Variants found for this Bike!",
        false
      );
    } else {
      const mapped = variants?.map(async (variant) => {
        const variantObj = variant.toObject();
        // if (variantObj.interiorImages.length > 0) {
        //   for (let i = 0; i < variantObj?.interiorImages?.length; i++) {
        //     variantObj.interiorImages[i] = await safeGetPresignedUrl(
        //       variantObj.interiorImages[i]
        //     );
        //   }
        // }
        if (variantObj?.exteriorImages?.length > 0) {
          for (let i = 0; i < variantObj.exteriorImages.length; i++) {
            variantObj.exteriorImages[i] = await safeGetPresignedUrl(
              variantObj.exteriorImages[i]
            );
          }
        }
        if (variantObj?.mainImages?.length > 0) {
          for (let i = 0; i < variantObj.mainImages.length; i++) {
            variantObj.mainImages[i] = await safeGetPresignedUrl(
              variantObj.mainImages[i]
            );
          }
        }
        if (variantObj?.colours?.length > 0) {
          for (let i = 0; i < variantObj.colours.length; i++) {
            variantObj.colours[i].img = await safeGetPresignedUrl(
              variantObj.colours[i].img
            );
          }
        }
        return variantObj;
      });

      variants = await Promise.all(mapped);
    }

    return handleResponse(
      res,
      200,
      "Successfully fetched bike Variant.",
      true,
      {
        data: {
          variants,
          bike: bikeModel[0],
        },
      }
    );
  } catch (err) {
    console.error("Error while getting Bike Variant! ", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};
