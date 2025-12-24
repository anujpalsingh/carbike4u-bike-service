import mongoose from "mongoose";
import Bike from "../../models/bike/Bike.js";
import {
  handleResponse,
  getUrlToKeyArray,
  moveImagesFromTemp,
  deleteImages,
  seperateArray,
  createSlug,
  basicBikeSelectionPipeline,
} from "../../utils/helper.js";
import { safeGetPresignedUrl } from "../../utils/s3.js";
// import { getRedisClient } from "../../utils/redis.js";

export const createNewBike = async (req, res) => {
    console.log("🔥 createNewBike HIT");
  try {
    const {
      modelName,
      brandId,
      description,
      launchDate,
      isElectric,
      mainImages = [],
    //   interiorImages = [],
      exteriorImages = [],
    } = req.body;

    const colours = req.body.colours || [];
    const bikeFaqs = req.body.bikeFaqs || [];

    if (!brandId || !mongoose.Types.ObjectId.isValid(brandId)) {
      return handleResponse(res, 400, "Invalid brandId", false);
    }

    const priceRange = req.body.priceRange || { min: 0, max: 0 };

    const [mainResult, interiorResult, exteriorResult] = await Promise.all([
      moveImagesFromTemp(mainImages, "bikes/main"),
    //   moveImagesFromTemp(interiorImages, "bikes/interior"),
      moveImagesFromTemp(exteriorImages, "bikes/exterior"),
    ]);

    const colorImages = colours.map((c) => c.img).filter(Boolean); // only non-empty images
    const { movedKeys: colorMovedKeys = [] } = await moveImagesFromTemp(
      colorImages,
      "bikes/colors"
    );

    let movedIndex = 0;
    const updatedColours = colours.map((color) => {
      // Only update temp images that actually moved
      if (!color.img || !color.img.startsWith("temp")) return color;
      const newImgKey = colorMovedKeys[movedIndex++];
      if (!newImgKey) {
        // Move failed, skip updating
        return color;
      }
      return { ...color, img: newImgKey };
    });
    const slug = createSlug(modelName);

    const newBike = {
      slug,
      modelName,
      brandId,
      priceRange,
      description,
      isElectric,
      launchDate,
      colours: updatedColours || [],
      bikeFaqs: bikeFaqs || [],
      mainImages: mainResult?.movedKeys || [],
    //   interiorImages: interiorResult.movedKeys,
      exteriorImages: exteriorResult?.movedKeys || [],
    };
    const bike = await Bike.create(newBike);
    return handleResponse(res, 201, "Bike created successfully.", true, {
      data: bike,
    });
  } catch (err) {
    console.log("Error while creating Bike! ", err);
    return handleResponse(res, 500, "Internal Server Error!");
  }
};

export const getSingleBike = async (req, res) => {
  const { slugOrId } = req.params;
  if (!slugOrId) {
    return handleResponse(res, 400, "SlugOrId is required!", false);
  }

  const query = mongoose.Types.ObjectId.isValid(slugOrId)
    ? { _id: new mongoose.Types.ObjectId(slugOrId) }
    : { slug: slugOrId };

  try {
    const pipeline = basicBikeSelectionPipeline({
      before: [
        {
          $match: {
            ...query,
          },
        },
      ],
      
    });

    let [bike] = await Bike.aggregate(pipeline);
    let bikeData = await Bike.aggregate(pipeline);

    if (!bike) {
      return handleResponse(res, 404, "No bike found with this id", false);
    } else {
      const bikeObj = bike;
      const brandInfo = {};
      if (bike.brandId && bike.brand.brandIcon) {
        brandInfo.brandIcon = await safeGetPresignedUrl(bike.brand.brandIcon);
        brandInfo.brandName = bike.brand.brandName;
        brandInfo.slug = bike.brand.slug;
      }
    //   if (bikeObj.interiorImages) {
    //     for (let i = 0; i < bikeObj.interiorImages.length; i++) {
    //       bikeObj.interiorImages[i] = await safeGetPresignedUrl(
    //         bikeObj.interiorImages[i]
    //       );
    //     }
    //   }
      if (bikeObj.exteriorImages) {
        for (let i = 0; i < bikeObj.exteriorImages.length; i++) {
          bikeObj.exteriorImages[i] = await safeGetPresignedUrl(
            bikeObj.exteriorImages[i]
          );
        }
      }
      if (bikeObj.mainImages) {
        for (let i = 0; i < bikeObj.mainImages.length; i++) {
          bikeObj.mainImages[i] = await safeGetPresignedUrl(
            bikeObj.mainImages[i]
          );
        }
      }
      if (bikeObj.colours && bikeObj.colours.length) {
        for (let i = 0; i < bikeObj.colours.length; i++) {
          bikeObj.colours[i].img = await safeGetPresignedUrl(
            bikeObj.colours[i].img
          );
        }
      }
      bikeObj.brandInfo = brandInfo;
      console.log("bikeObj -> ",bikeObj);
      bike = bikeObj;
      await Bike.updateOne({ _id: bike._id }, { $inc: { viewCount: 1 } });
      return handleResponse(res, 200, "Successfully fetched bike Details.", true, { data: bikeObj });
    }
  } catch (err) {
    console.error("Error in getting single bike", err);
    handleResponse(res, 500, "Internal Server Error!");
  }
};

export const getAllBikes = async (req, res) => {
  try {
    const pipeline = basicBikeSelectionPipeline();

    let bikeData = await Bike.aggregate(pipeline);

    if (!bikeData) {
      return handleResponse(res, 404, "No Bikes Found!", false);
    } else {
      const bikeDataWithUrls = await Promise.all(
        bikeData.map(async (bike) => {
          const bikeObj = bike;
          const brandInfo = {};
          if (bike.brand && bike.brand.brandIcon) {
            brandInfo.brandIcon = await safeGetPresignedUrl(
              bike.brand.brandIcon
            );
            brandInfo.brandName = bike.brand.brandName;
            brandInfo.slug = bike.brand.slug;
          }
          // if (bikeObj.exteriorImages) {
          //   for (let i = 0; i < bikeObj.exteriorImages.length; i++) {
          //     bikeObj.exteriorImages[i] = await safeGetPresignedUrl(
          //       bikeObj.exteriorImages[i]
          //     );
          //   }
          // }
          if (bikeObj.mainImages) {
            for (let i = 0; i < bikeObj.mainImages.length; i++) {
              bikeObj.mainImages[i] = await safeGetPresignedUrl(
                bikeObj.mainImages[i]
              );
            }
          }
          // if (bikeObj.colours && bikeObj.colours.length) {
          //   for (let i = 0; i < bikeObj.colours.length; i++) {
          //     bikeObj.colours[i].img = await safeGetPresignedUrl(
          //       bikeObj.colours[i].img
          //     );
          //   }  
          // }
          return bikeObj;
        })
      );
      bikeData = bikeDataWithUrls;
      return handleResponse(res, 200, "successfully fetched all cars details.", true, {
        data: bikeData,
      });
    }
  } catch (err) {
    console.error("Error in getting all cars", err);
    handleResponse(res, 500, "Internal Server Error!");
  }
};

export const updateBike = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return handleResponse(res, 404, "Invalid Id", false);
    }

    const {
      modelName,
      brandId,
      description,
      launchDate,
      isElectric,
      bikeFaqs,
    } = req.body;

    if (!brandId || !mongoose.Types.ObjectId.isValid(brandId)) {
      return handleResponse(res, 400, "Invalid brandId", false);
    }

    const priceRange = req.body.priceRange || { min: 0, max: 0 };
    // const uploadedKeys = { exterior: [], interior: [], others: [] };
    const existingBike = await Bike.findById(id);
    if (!existingBike) {
      return handleResponse(res, 404, "Bike not found with this Id!", false);
    }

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
    const mainInterior = await moveImagesFromTemp(
      movedInteriorImages,
      "bikes/interior"
    );
    const mainExterior = await moveImagesFromTemp(
      movedExteriorImages,
      "bikes/exterior"
    );
    const keepMainImagesKey = await getUrlToKeyArray(keepMainImages);
    // const keepInteriorImagesKey = await getUrlToKeyArray(keepInteriorImages);
    const keepExteriorImagesKey = await getUrlToKeyArray(keepExteriorImages);

    // merge old + new images
    const updatedMainImages = [
      ...existingBike.mainImages.filter((img) =>
        keepMainImagesKey.includes(img)
      ), // keep old images that were not removed
      ...mainResult.movedKeys, // add new images
    ];

    // const updatedInteriorImages = [
    //   ...existingBike.interiorImages.filter((img) =>
    //     keepInteriorImagesKey.includes(img)
    //   ),
    //   ...mainInterior.movedKeys,
    // ];

    const updatedExteriorImages = [
      ...existingBike.exteriorImages.filter((img) =>
        keepExteriorImagesKey.includes(img)
      ),
      ...mainExterior.movedKeys,
    ];

    const deleteMainImages = existingBike?.mainImages.filter(
      (img) => !keepMainImagesKey.includes(img)
    );
    // const deleteInteriorImages = existingBike?.interiorImages.filter(
    //   (img) => !keepInteriorImagesKey.includes(img)
    // );
    const deleteExteriorImages = existingBike?.exteriorImages.filter(
      (img) => !keepExteriorImagesKey.includes(img)
    );

    const newColours = req.body.colours || [];
    const colorImages = newColours.map((c) => c.img).filter(Boolean);
    const [movedColours, keepColours] = await seperateArray(colorImages);

    const { movedKeys: movedColorKeys = [] } = await moveImagesFromTemp(
      movedColours,
      "bikes/colors"
    );

    const keepColoursKey = await getUrlToKeyArray(keepColours);

    const deleteColours = existingBike?.colours.filter(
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

    const updateBike = {
      modelName,
      brandId,
      priceRange,
      description,
      isElectric,
      launchDate,
      colours: updatedColours || [],
      bikeFaqs: bikeFaqs || [],
      mainImages: updatedMainImages || [],
    //   interiorImages: updatedInteriorImages || [],
      exteriorImages: updatedExteriorImages || [],
    };
    const updatedBike = await Bike.findByIdAndUpdate({ _id: id }, updateBike, {
      new: true,
    });
    return handleResponse(res, 200, "Bike updated successfully.", true, {
      data: updatedBike,
    });
  } catch (err) {
    console.log("Error while updating bike! ", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};

export const deleteBikeById = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return handleResponse(res, 404, "Invalid Id", false);
  }
  try {
    const bike = await Bike.findByIdAndDelete(id);
    if (!bike) {
      return handleResponse(res, 404, "Bike not found", false);
    }

    // const interiorImages = bike.interiorImages || [];
    const exteriorImages = bike.exteriorImages || [];
    const mainImages = bike.mainImages || [];
    const colorImages = (bike.colours || []).map((c) => c.img).filter(Boolean);

    // delete all in parallel for speed
    await Promise.all([
    //   deleteImages(interiorImages),
      deleteImages(exteriorImages),
      deleteImages(mainImages),
      deleteImages(colorImages),
    ]);

    return handleResponse(res, 200, "Bike Deleted Successfully", true);
  } catch (err) {
    console.log("Error deleting the bike", err);
    return handleResponse(res, 500, "Internal Server Error", false);
  }
};

export const compareBikes = async (req, res) => {
  const { bikeSlugs } = req.body;

  const bikeSlugsArray = bikeSlugs?.split("(vs)");

  if (!bikeSlugsArray?.length) {
    return handleResponse(res, 400, "Please Provide a valid slug!", false);
  }

  if(bikeSlugsArray?.length < 2){
    return handleResponse(res,400,"Please select at least 2 bikes to compare!",false);
  }

  const pipeline = basicBikeSelectionPipeline({
    before: [{ $match: { slug: { $in: bikeSlugsArray } } }],
  });

  try {
    const result = await Bike.aggregate(pipeline);

    const bikeWithImages = await Promise.all(
      result.map(async (bike) => {
        if (bike?.mainImages?.length) {
          for (let i = 0; i < bike.mainImages.length; i++) {
            bike.mainImages[i] = await safeGetPresignedUrl(bike.mainImages[i]);
          }
        }
        return bike;
      })
    );

    return handleResponse(res, 200, "Bike Fetched Successfully!", true, {
      data: bikeWithImages,
    });
  } catch (err) {
    console.error("Error while compareBikes!", err);
    handleResponse(res, 500, "Internal Server Error!");
  }
};

export const upcomingBikes = async (req, res) => {
  try {
    const pipeline = [
      ...basicBikeSelectionPipeline({
        before: [
          {
            $match: {
              launchDate: { $gt: new Date() },
            },
          },
        ],
        after: [
          {
            $sort: {
              viewCount: -1,
            },
          },
          {
            $limit: 10,
          },
          {
            $project: {
              "brand.brandIcon": 1,
              // "brand.__v": 0,
              // "brand.updatedAt": 0,
              // "brand.createdAt": 0,
              brandId: 1,
            //   interiorImages: 1,
              exteriorImages: 1,
              __v: 0,
              // updatedAt: 0,
              // createdAt: 0,
            },
          },
        ],
      }),
    ];

    let bikeData = await Bike.aggregate(pipeline);

    if (!bikeData) {
      return handleResponse(res, 404, "No cars found", false);
    } else {
      const bikeDataWithUrls = await Promise.all(
        bikeData.map(async (bike) => {
          const bikeObj = bike;
          const brandInfo = {};
          if (bike.brandId && bike.brand.brandIcon) {
            brandInfo.brandIcon = await safeGetPresignedUrl(
              bike.brand.brandIcon
            );
            brandInfo.brandName = bike.brand.brandName;
            brandInfo.slug = bike.brand.slug;
          }

        //   if (bikeObj.interiorImages) {
        //     for (let i = 0; i < bikeObj.interiorImages.length; i++) {
        //       bikeObj.interiorImages[i] = await safeGetPresignedUrl(
        //         bikeObj.interiorImages[i]
        //       );
        //     }
        //   }
          if (bikeObj.exteriorImages) {
            for (let i = 0; i < bikeObj.exteriorImages.length; i++) {
              bikeObj.exteriorImages[i] = await safeGetPresignedUrl(
                bikeObj.exteriorImages[i]
              );
            }
          }
          if (bikeObj.mainImages) {
            for (let i = 0; i < bikeObj.mainImages.length; i++) {
              bikeObj.mainImages[i] = await safeGetPresignedUrl(
                bikeObj.mainImages[i]
              );
            }
          }
          if (bikeObj.colours && bikeObj.colours.length) {
            for (let i = 0; i < bikeObj.colours.length; i++) {
              bikeObj.colours[i].img = await safeGetPresignedUrl(
                bikeObj.colours[i].img
              );
            }
          }
          bikeObj.brandInfo = brandInfo;
          return bikeObj;
        })
      );
      bikeData = bikeDataWithUrls;
    }
    return handleResponse(res, 200, "Upcoming Bikes", true, { data: bikeData });
  } catch (err) {
    console.error("Error while fetching upcoming Bikes!", err);
    return handleResponse(res, 500, "Internal server error!", false);
  }
};

export const newlyLaunchedBikes = async (req, res) => {
  const daysAgo = 30;
  const dateThreshold = new Date();
  dateThreshold.setDate(dateThreshold.getDate() - daysAgo);

  const pipeline = [
    ...basicBikeSelectionPipeline({
      before: [
        {
          $match: {
            launchDate: { $gte: dateThreshold },
          },
        },
      ],
      after: [
        {
          $sort: {
            viewCount: -1,
          },
        },
        {
          $limit: 10,
        },
        {
          $project: {
            "brand.brandIcon": 1,
            // "brand.__v": 0,
            "brand.updatedAt": 0,
            "brand.createdAt": 0,
            brandId: 1,
            // interiorImages: 1,
            exteriorImages: 1,
            __v: 0,
            // updatedAt: 0,
            // createdAt: 0,
          },
        },
      ],
    }),
  ];

  try {
    let bikeData = await Bike.aggregate(pipeline);

    if (!bikeData) {
      return handleResponse(res, 404, "No bikes found!", false);
    } else {
      const bikeDataWithUrls = await Promise.all(
        bikeData.map(async (bike) => {
          const bikeObj = bike;
          const brandInfo = {};
          if (bike.brandId && bike.brand.brandIcon) {
            brandInfo.brandIcon = await safeGetPresignedUrl(
              bike.brand.brandIcon
            );
            brandInfo.brandName = bike.brand.brandName;
            brandInfo.slug = bike.brand.slug;
          }

        //   if (bikeObj.interiorImages) {
        //     for (let i = 0; i < bikeObj.interiorImages.length; i++) {
        //       bikeObj.interiorImages[i] = await safeGetPresignedUrl(
        //         bikeObj.interiorImages[i]
        //       );
        //     }
        //   }
          if (bikeObj.exteriorImages) {
            for (let i = 0; i < bikeObj.exteriorImages.length; i++) {
              bikeObj.exteriorImages[i] = await safeGetPresignedUrl(
                bikeObj.exteriorImages[i]
              );
            }
          }
          if (bikeObj.mainImages) {
            for (let i = 0; i < bikeObj.mainImages.length; i++) {
              bikeObj.mainImages[i] = await safeGetPresignedUrl(
                bikeObj.mainImages[i]
              );
            }
          }
          if (bikeObj.colours && bikeObj.colours.length) {
            for (let i = 0; i < bikeObj.colours.length; i++) {
              bikeObj.colours[i].img = await safeGetPresignedUrl(
                bikeObj.colours[i].img
              );
            }
          }
          bikeObj.brandInfo = brandInfo;
          return bikeObj;
        })
      );
      bikeData = bikeDataWithUrls;
    }
    return handleResponse(res, 200, "Newly Launched Bikes.", true, {
      data: bikeData,
    });
  } catch (err) {
    console.error("Error while fetching newly launched bikes! ", err);
    return handleResponse(res, 500, "Internal Server Error!", false);
  }
};
