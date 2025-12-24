import mongoose from "mongoose";

const bikeSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true },
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brands", // Must match the model name exactly
      default: null,
    },
    modelName: { type: String, default: "" },
    colours: {
      type: [
        {
          name: { type: String },
          img: { type: String },
          primaryColorCode: { type: String, default: "" },
          type: { type: String, default: "" },
          secondaryColorCode: { type: String, default: "" }, // put only if the color is dualTone
        },
      ],
      default: [],
    },
    description: { type: String, default: "" },
    bikeFaqs: [
      {
        question: { type: String, default: "" },
        answer: { type: String, default: "" },
      },
    ],

    //images
    // interiorImages: { type: [String], default: [] },
    exteriorImages: { type: [String], default: [] },
    mainImages: { type: [String], default: [] }, // change to mainImage
    launchDate: { type: Date },
    priceRange: {
      min: { type: Number, default: 0 },
      max: { type: Number, default: 0 },
    },

    isElectric: { type: Boolean, default: false },
    viewCount: { type: Number, default: 0 },

    // price: { type: String, required: true },
    fuelType: { type: [String], default: [] },
    // category: { type: String, default: "" }, //sedan,suv etc.

    // transmission: { type: [String], default: [] },
    // mileage: {
    //   min: { type: Number },
    //   max: { type: Number },
    // },
    // engineDisplacement: {
    //   min: { type: Number },
    //   max: { type: Number },
    // },
    // power: {
    //   min: { type: Number },
    //   max: { type: Number },
    // },
    // seatingCapacity: { type: Number },
    // torque: {
    //   min: { type: Number },
    //   max: { type: Number },
    // },
    // driveType: { type: [String], default: [] },
    // groundClearance: {
    //   min: { type: Number },
    //   max: { type: Number },
    // },
    globalNCapRating: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const Bike = mongoose.model("Bike", bikeSchema);

export default Bike;
