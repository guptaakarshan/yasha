import Contact from '../models/Contact.js';

/**
 * @desc Submit customer contact message/inquiry
 * @route POST /api/contacts
 */
export const submitContact = async (req, res, next) => {
  try {
    const { name, email, phone, subject, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and message are required',
      });
    }

    const contact = await Contact.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone ? phone.trim() : '',
      subject: subject ? subject.trim() : 'General Inquiry',
      message: message.trim(),
    });

    res.status(201).json({
      success: true,
      message: 'Thank you for reaching out! Our kitchen team will contact you shortly.',
      data: contact,
    });
  } catch (error) {
    next(error);
  }
};
