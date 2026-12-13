import Product from '../models/Product.js';

/**
 * @desc Get all products with filtering, sorting, and pagination
 * @route GET /api/products
 */
export const getProducts = async (req, res, next) => {
  try {
    const { category, search, sort, filter, limit = 50, page = 1 } = req.query;

    const query = {};

    // 1. Category Filter
    if (category && category !== 'All Products') {
      query.category = category;
    }

    // 2. Search Filter
    if (search && search.trim()) {
      const q = search.trim();
      query.$or = [
        { name: { $regex: q, $options: 'i' } },
        { desc: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } },
        { displayCategory: { $regex: q, $options: 'i' } },
      ];
    }

    // 3. Faceted Filter
    if (filter) {
      if (filter === 'under-200') {
        query.price = { $lt: 200 };
      } else if (filter === '200-300') {
        query.price = { $gte: 200, $lte: 300 };
      } else if (filter === 'above-300') {
        query.price = { $gt: 300 };
      } else if (filter === 'bestseller') {
        query.isFeatured = true;
      }
    }

    // 4. Sorting
    let sortObj = { createdAt: -1 };
    if (sort === 'price-asc') {
      sortObj = { price: 1 };
    } else if (sort === 'price-desc') {
      sortObj = { price: -1 };
    } else if (sort === 'name') {
      sortObj = { name: 1 };
    } else if (sort === 'rating') {
      sortObj = { rating: -1, reviews: -1 };
    }

    const total = await Product.countDocuments(query);
    const parsedLimit = parseInt(limit, 10);
    const parsedPage = parseInt(page, 10);
    const skip = (parsedPage - 1) * parsedLimit;

    const products = await Product.find(query)
      .sort(sortObj)
      .skip(skip)
      .limit(parsedLimit);

    res.json({
      success: true,
      count: products.length,
      total,
      page: parsedPage,
      pages: Math.ceil(total / parsedLimit),
      data: products,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Get single product by id or slug
 * @route GET /api/products/:id
 */
export const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    // First try by custom slug id, then by Mongo ObjectId if valid
    let product = await Product.findOne({ id });

    if (!product && id.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(id);
    }

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product not found with identifier '${id}'`,
      });
    }

    res.json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Get similar products in the same category
 * @route GET /api/products/:id/similar
 */
export const getSimilarProducts = async (req, res, next) => {
  try {
    const { id } = req.params;
    const product = await Product.findOne({ id });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    const similar = await Product.find({
      category: product.category,
      id: { $ne: product.id },
    }).limit(4);

    res.json({
      success: true,
      count: similar.length,
      data: similar,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Get category breakdown counts
 * @route GET /api/products/stats/categories
 */
export const getCategoryStats = async (req, res, next) => {
  try {
    const stats = await Product.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
        },
      },
    ]);

    const total = await Product.countDocuments();
    const result = {
      'All Products': total,
    };

    stats.forEach((item) => {
      result[item._id] = item.count;
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Create new product (Admin only)
 * @route POST /api/products
 */
export const createProduct = async (req, res, next) => {
  try {
    const product = await Product.create(req.body);
    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Update product (Admin only)
 * @route PUT /api/products/:id
 */
export const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    let product = await Product.findOneAndUpdate({ id }, req.body, {
      new: true,
      runValidators: true,
    });

    if (!product && id.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findByIdAndUpdate(id, req.body, {
        new: true,
        runValidators: true,
      });
    }

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Delete product (Admin only)
 * @route DELETE /api/products/:id
 */
export const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    let product = await Product.findOneAndDelete({ id });

    if (!product && id.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findByIdAndDelete(id);
    }

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    res.json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

