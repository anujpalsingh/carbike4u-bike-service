import mongoose from "mongoose";

const variantSchema = new mongoose.Schema({
  modelId: { type: mongoose.Schema.Types.ObjectId, ref: "Bike" },
  brandId:{type:mongoose.Schema.Types.ObjectId,ref:"Brand"},
  name: { type: String, required: true },
  slug: { type: String, unique: true, required:true }, // For SEO URLs like carName-variantName
  price: { type: Number, required: true },
  //bikeImages
//   interiorImages: { type: [String], default: [] },
  exteriorImages: { type: [String], default: [] },
  mainImages: { type: [String], default: [] },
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

  // priceSpec: {
  //   exShowroomPrice: { type: String, default: "0" },
  //   rto: { type: String, default: "0" },
  //   insurance: { type: String, default: "0" },
  //   others: { type: String, default: "0" },
  //   optional: { type: String, default: "0" },
  //   onRoadPrice: { type: String, default: "0" },
  //   emi: {
  //     amountPerMonth: { type: String, default: "0" },
  //     note: { type: String, default: "" },
  //   },
  //   priceDesc: { type: String, default: "" },
  //   ad: { type: String, default: "" },
  // },

  safetyFeatures: { type: [String], default: [] },
  keySpecifications: {
    engine: { type: String, default: "" },
    engineDisplacement:{type:Number,},
    cylinders: { type: String, default: "" },
    fuelType: { type: String, default: "" },
    maxPower: { type: Number, default: 0 },
    maxTorque: { type: Number, default: 0 },
    transmission: { type: String, default: "" },
    driveType: { type: String, default: "" },
    seatingCapacity: { type: Number, default: 0 },
    bootSpace: { type: String, default: "" },
    length: { type: Number, default: 0 },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    wheelbase: { type: Number, default: 0 },
    bodyType: { type: String, default: "" },
    mileage: { type: Number, default:0},
    groundClearance: { type: Number, default: 0 },
  },

  isSpecialEdition: { type: Boolean, default: false },
  // specialEditionDetails: {
  //   name:{type:String,default:""},
  //   description: { type: String, default: "" },
  //   // highlights: { type: [String], default: [] }, // add the new features.
  //   // images: { type: [String], default: [] },
  // },

  evDetails: {
    // this field is specific for electric vehicles only
    motorType: { type: String, default: "" },
    fastCharging: { type: Boolean, default: false },
    chargingTimeFast: { type: String, default: "" },
    chargingPortType: { type: String, default: "" },
    batteryCapacity: { type: String, default: "" },
    range: { type: String, default: "" },
    chargingTime: { type: String, default: "" },
    batteryType: { type: String, default: "" },
  },

  fuelEconomy: {
    city: { type: String, default: "" },
    highway: { type: String, default: "" },
  },
  launchDate: { type: Date },
  description: { type: String, default: "" },
  bikeFaqs: [
    {
      question: { type: String, default: "" },
      answer: { type: String, default: "" },
    },
  ],
});

variantSchema.index({ adminCarId: 1 });

const BikeVariant = mongoose.model("BikeVariant", variantSchema);
export default BikeVariant;
