const express = require('express');
const router = express.Router();
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const { Parser } = require('json2csv');
const ExcelJS = require('exceljs');
const Product = require('../models/Product');
const Category = require('../models/Category');
const authMiddleware = require('../middleware/auth');
const { Op } = require('sequelize');

// Multer configuration for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = './uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir);
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ storage });

// Get all products with pagination, sorting, and search
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
      search = '',
      categoryId = ''
    } = req.query;

    const offset = (page - 1) * limit;
    
    // Build where clause for search
    const whereClause = {};
    
    if (search) {
      whereClause.name = { [Op.like]: `%${search}%` };
    }
    
    if (categoryId) {
      whereClause.categoryId = categoryId;
    }

    // Include category for search by category name
    const includeClause = [{
      model: Category,
      as: 'category',
      attributes: ['id', 'name', 'uniqueId'],
      where: search ? { name: { [Op.like]: `%${search}%` } } : undefined,
      required: false
    }];

    const { count, rows } = await Product.findAndCountAll({
      where: whereClause,
      include: includeClause,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [[sortBy, sortOrder.toUpperCase()]],
      distinct: true
    });

    res.json({
      products: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching products', error: error.message });
  }
});

// Get product by ID
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id, {
      include: [{
        model: Category,
        as: 'category',
        attributes: ['id', 'name', 'uniqueId']
      }]
    });
    
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching product', error: error.message });
  }
});

// Create product (protected)
router.post('/', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    const { name, price, categoryId } = req.body;
    const image = req.file ? req.file.path : null;

    if (!name || !price || !categoryId) {
      return res.status(400).json({ message: 'Name, price, and category are required' });
    }

    const category = await Category.findByPk(categoryId);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const product = await Product.create({
      name,
      price,
      categoryId,
      image
    });

    const productWithCategory = await Product.findByPk(product.id, {
      include: [{
        model: Category,
        as: 'category',
        attributes: ['id', 'name', 'uniqueId']
      }]
    });

    res.status(201).json({
      message: 'Product created successfully',
      product: productWithCategory
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating product', error: error.message });
  }
});

// Update product (protected)
router.put('/:id', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    const { name, price, categoryId } = req.body;
    const product = await Product.findByPk(req.params.id);
    
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (categoryId) {
      const category = await Category.findByPk(categoryId);
      if (!category) {
        return res.status(404).json({ message: 'Category not found' });
      }
      product.categoryId = categoryId;
    }

    if (name) product.name = name;
    if (price) product.price = price;
    if (req.file) product.image = req.file.path;
    
    await product.save();

    const updatedProduct = await Product.findByPk(product.id, {
      include: [{
        model: Category,
        as: 'category',
        attributes: ['id', 'name', 'uniqueId']
      }]
    });
    
    res.json({
      message: 'Product updated successfully',
      product: updatedProduct
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating product', error: error.message });
  }
});

// Delete product (protected)
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id);
    
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    // Delete image file if exists
    if (product.image && fs.existsSync(product.image)) {
      fs.unlinkSync(product.image);
    }
    
    await product.destroy();
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting product', error: error.message });
  }
});

// Bulk upload products from CSV (protected)
router.post('/bulk/upload', authMiddleware, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'CSV file is required' });
    }

    const products = [];
    const errors = [];
    let lineNumber = 1;

    // Stream processing to handle large files
    const stream = fs.createReadStream(req.file.path)
      .pipe(csv());

    stream.on('data', async (row) => {
      lineNumber++;
      try {
        const { name, price, categoryId } = row;

        if (!name || !price || !categoryId) {
          errors.push({ line: lineNumber, message: 'Missing required fields', data: row });
          return;
        }

        products.push({
          name,
          price: parseFloat(price),
          categoryId: parseInt(categoryId)
        });
      } catch (error) {
        errors.push({ line: lineNumber, message: error.message, data: row });
      }
    });

    stream.on('end', async () => {
      try {
        // Bulk insert in batches to avoid timeout
        const batchSize = 1000;
        let successCount = 0;

        for (let i = 0; i < products.length; i += batchSize) {
          const batch = products.slice(i, i + batchSize);
          await Product.bulkCreate(batch, { validate: true });
          successCount += batch.length;
        }

        // Clean up uploaded file
        fs.unlinkSync(req.file.path);

        res.json({
          message: 'Bulk upload completed',
          success: successCount,
          errors: errors.length,
          errorDetails: errors
        });
      } catch (error) {
        res.status(500).json({ message: 'Error during bulk insert', error: error.message });
      }
    });

    stream.on('error', (error) => {
      fs.unlinkSync(req.file.path);
      res.status(500).json({ message: 'Error reading CSV file', error: error.message });
    });

  } catch (error) {
    res.status(500).json({ message: 'Error processing bulk upload', error: error.message });
  }
});

// Download report in CSV format (protected)
router.get('/report/csv', authMiddleware, async (req, res) => {
  try {
    const products = await Product.findAll({
      include: [{
        model: Category,
        as: 'category',
        attributes: ['name']
      }]
    });

    const data = products.map(p => ({
      id: p.id,
      uniqueId: p.uniqueId,
      name: p.name,
      price: p.price,
      category: p.category.name,
      createdAt: p.createdAt
    }));

    const parser = new Parser();
    const csv = parser.parse(data);

    res.header('Content-Type', 'text/csv');
    res.header('Content-Disposition', 'attachment; filename=products-report.csv');
    res.send(csv);
  } catch (error) {
    res.status(500).json({ message: 'Error generating CSV report', error: error.message });
  }
});

// Download report in XLSX format (protected)
router.get('/report/xlsx', authMiddleware, async (req, res) => {
  try {
    const products = await Product.findAll({
      include: [{
        model: Category,
        as: 'category',
        attributes: ['name']
      }]
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Products');

    worksheet.columns = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Unique ID', key: 'uniqueId', width: 40 },
      { header: 'Name', key: 'name', width: 30 },
      { header: 'Price', key: 'price', width: 15 },
      { header: 'Category', key: 'category', width: 20 },
      { header: 'Created At', key: 'createdAt', width: 20 }
    ];

    products.forEach(p => {
      worksheet.addRow({
        id: p.id,
        uniqueId: p.uniqueId,
        name: p.name,
        price: p.price,
        category: p.category.name,
        createdAt: p.createdAt
      });
    });

    res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.header('Content-Disposition', 'attachment; filename=products-report.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    res.status(500).json({ message: 'Error generating XLSX report', error: error.message });
  }
});

module.exports = router;
