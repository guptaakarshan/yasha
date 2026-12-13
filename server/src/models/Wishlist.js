import mongoose from 'mongoose';

const wishlistSchema = new mongoose.Schema(
  {
    userIdentifier: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    // Array of string product slugs (e.g. 'garam-masala') or ObjectIds
    productIds: [
      {
        type: String,
        required: true,
        trim: true,
      },
    ],
  },
  {
    timestamps: true,
  }
);

const Wishlist = mongoose.model('Wishlist', wishlistSchema);
export default Wishlist;
