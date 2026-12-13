import Subscriber from '../models/Subscriber.js';

/**
 * @desc Subscribe email to newsletter ("Join Our Table")
 * @route POST /api/subscribers
 */
export const subscribeEmail = async (req, res, next) => {
  try {
    const { email, source = 'storefront' } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email address is required',
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const existing = await Subscriber.findOne({ email: cleanEmail });
    if (existing) {
      return res.json({
        success: true,
        message: 'You are already subscribed to the Yasha family table!',
        data: existing,
      });
    }

    const subscriber = await Subscriber.create({
      email: cleanEmail,
      source,
    });

    res.status(201).json({
      success: true,
      message: 'Thank you for joining our table! Welcome to Yasha Naturals.',
      data: subscriber,
    });
  } catch (error) {
    next(error);
  }
};
