import mongoose from "mongoose";

const UserSchema = new mongoose.Schema({
  telefono: { type: String, required: true, unique: true },
  name: { type: String, default: null },
  email: { type: String, default: null }
});

export default mongoose.model("User", UserSchema);
