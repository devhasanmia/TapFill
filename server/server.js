import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import dns from 'dns';

dotenv.config();

// Set Google DNS for all Node.js DNS lookups
dns.setServers(['8.8.8.8', '8.8.4.4']);

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS for Chrome Extension requests
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve Static Front-end Form Dashboard
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(__dirname, 'public')));

// Connect to MongoDB
const mongoURI = process.env.MONGODB_URI || 'mongodb+srv://devhasanmia:5eIHM6jvtxpao4zJ@invexa-db.ppejtct.mongodb.net/tapfill';
mongoose.connect(mongoURI)
  .then(() => console.log('Successfully connected to MongoDB.'))
  .catch(err => {
    console.error('MongoDB connection error:', err.message);
    console.log('Please ensure MongoDB is installed and running locally, or configure MONGODB_URI in your .env file.');
  });

// Define Mongoose Schema for Shopkeepers
const ShopkeeperSchema = new mongoose.Schema({
  mobileNo: { type: String, required: true, unique: true, index: true },
  password: { type: String, required: true },
  shopName: String,
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' }
}, { timestamps: true });

const Shopkeeper = mongoose.model('Shopkeeper', ShopkeeperSchema);

// Define Mongoose Schema for Teletalk Job Profile
const ProfileSchema = new mongoose.Schema({
  createdBy: { type: String, required: true, index: true },
  mobileNo: { type: String, required: true, index: true },

  // Basic Info
  name: String,
  name_bn: String,
  father: String,
  father_bn: String,
  mother: String,
  mother_bn: String,
  religion: String,
  gender: String,
  marital_status: String,
  spouse_name: String,
  mobile: String,
  email: String,
  quota: String,
  dep_status: String,

  // Identity Docs
  nid: String,
  nid_no: String,
  breg: String,
  breg_no: String,
  passport: String,
  passport_no: String,
  dob: String,

  // Present Address
  present_careof: String,
  present_village: String,
  present_district: String,
  present_upazila: String,
  present_post: String,
  present_postcode: String,

  // Permanent Address
  permanent_careof: String,
  permanent_village: String,
  permanent_district: String,
  permanent_upazila: String,
  permanent_post: String,
  permanent_postcode: String,

  // Education: SSC
  ssc_exam: String,
  ssc_board: String,
  ssc_roll: String,
  ssc_year: String,
  ssc_group: String,
  ssc_result_type: String,
  ssc_result: String,

  // Education: HSC
  hsc_exam: String,
  hsc_board: String,
  hsc_roll: String,
  hsc_year: String,
  hsc_group: String,
  hsc_result_type: String,
  hsc_result: String,

  // Education: Graduation
  gra_exam: String,
  gra_subject: String,
  gra_institute: String,
  gra_year: String,
  gra_duration: String,
  gra_result_type: String,
  gra_result: String,

  // Education: Masters
  mas_exam: String,
  mas_subject: String,
  mas_institute: String,
  mas_year: String,
  mas_duration: String,
  mas_result_type: String,
  mas_result: String
}, { timestamps: true });

// Create Unique Index to ensure unique profiles per Shopkeeper + Mobile combination
ProfileSchema.index({ createdBy: 1, mobileNo: 1 }, { unique: true });

const Profile = mongoose.model('Profile', ProfileSchema);

// --- REST API ENDPOINTS ---

// --- SHOPKEEPER AUTHENTICATION ENDPOINTS ---

/**
 * Register Shopkeeper
 * POST /api/shopkeeper/register
 */
app.post('/api/shopkeeper/register', async (req, res) => {
  const { mobileNo, password, shopName } = req.body;

  if (!mobileNo || !password || !shopName) {
    return res.status(400).json({
      status: 'error',
      message: 'Mobile number, password, and shop name are required.'
    });
  }

  try {
    const existing = await Shopkeeper.findOne({ mobileNo: mobileNo.trim() });
    if (existing) {
      return res.status(400).json({
        status: 'error',
        message: 'A shopkeeper with this mobile number is already registered.'
      });
    }

    const newShopkeeper = new Shopkeeper({
      mobileNo: mobileNo.trim(),
      password: password,
      shopName: shopName.trim(),
      status: 'pending'
    });

    await newShopkeeper.save();

    res.status(201).json({
      status: 'success',
      message: 'Registration successful! Waiting for Admin approval.'
    });
  } catch (error) {
    console.error('Shopkeeper registration error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to register shopkeeper.'
    });
  }
});

/**
 * Login Shopkeeper
 * POST /api/shopkeeper/login
 */
app.post('/api/shopkeeper/login', async (req, res) => {
  const { mobileNo, password } = req.body;

  if (!mobileNo || !password) {
    return res.status(400).json({
      status: 'error',
      message: 'Both mobile number and password are required.'
    });
  }

  try {
    const shopkeeper = await Shopkeeper.findOne({ mobileNo: mobileNo.trim() });
    if (!shopkeeper || shopkeeper.password !== password) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid mobile number or password.'
      });
    }

    if (shopkeeper.status !== 'approved') {
      return res.status(403).json({
        status: 'error',
        message: `Your account is ${shopkeeper.status}. Please contact Admin.`
      });
    }

    res.json({
      status: 'success',
      message: 'Login successful.',
      data: {
        mobileNo: shopkeeper.mobileNo,
        shopName: shopkeeper.shopName
      }
    });
  } catch (error) {
    console.error('Shopkeeper login error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to log in.'
    });
  }
});

/**
 * Fetch Profile for Chrome Extension Autofill
 * GET /api/fetch?mobileNo=017XXXXXXXX&shopkeeperMobile=XXXX
 */
app.get('/api/fetch', async (req, res) => {
  const { mobileNo, shopkeeperMobile } = req.query;

  if (!mobileNo || !shopkeeperMobile) {
    return res.status(400).json({
      status: 'error',
      message: 'Both mobileNo and shopkeeperMobile are required parameters.'
    });
  }

  try {
    // Verify shopkeeper exists and is approved
    const shopkeeper = await Shopkeeper.findOne({ mobileNo: shopkeeperMobile.trim() });
    if (!shopkeeper || shopkeeper.status !== 'approved') {
      return res.status(403).json({
        status: 'error',
        message: 'Shopkeeper account is not approved or does not exist.'
      });
    }

    const profile = await Profile.findOne({
      mobileNo: mobileNo.trim(),
      createdBy: shopkeeperMobile.trim()
    });

    if (!profile) {
      return res.status(404).json({
        status: 'error',
        message: 'No profile found for this mobile number.'
      });
    }

    res.json({
      status: 'success',
      data: profile
    });
  } catch (error) {
    console.error('Fetch profile error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Internal server error while fetching profile.'
    });
  }
});

/**
 * Save or Update Profile from Web Dashboard Form
 * POST /api/profiles
 */
app.post('/api/profiles', async (req, res) => {
  const { mobileNo, shopkeeperMobile } = req.body;

  if (!mobileNo || !shopkeeperMobile) {
    return res.status(400).json({
      status: 'error',
      message: 'mobileNo and shopkeeperMobile are required fields.'
    });
  }

  try {
    // Verify shopkeeper is approved
    const shopkeeper = await Shopkeeper.findOne({ mobileNo: shopkeeperMobile.trim() });
    if (!shopkeeper || shopkeeper.status !== 'approved') {
      return res.status(403).json({
        status: 'error',
        message: 'Shopkeeper account is not approved or does not exist.'
      });
    }

    // Ensure mobile is in both mobile and mobileNo fields for compatibility
    const profileData = {
      ...req.body,
      mobile: mobileNo.trim(),
      mobileNo: mobileNo.trim(),
      createdBy: shopkeeperMobile.trim()
    };

    // Upsert profile for this shopkeeper specifically
    const updatedProfile = await Profile.findOneAndUpdate(
      { mobileNo: mobileNo.trim(), createdBy: shopkeeperMobile.trim() },
      profileData,
      { new: true, upsert: true, runValidators: true }
    );

    res.status(200).json({
      status: 'success',
      message: 'Profile saved successfully!',
      data: updatedProfile
    });
  } catch (error) {
    console.error('Save profile error:', error);
    res.status(500).json({
      status: 'error',
      message: error.code === 11000
        ? 'Duplicate profile found.'
        : 'Failed to save profile. Check details and try again.'
    });
  }
});

// Admin Passcode Authentication Middleware
const authenticateAdmin = (req, res, next) => {
  const clientPass = req.headers['x-admin-password'] || req.query.adminPassword;
  const adminPass = process.env.ADMIN_PASSWORD || 'admin123';
  if (clientPass !== adminPass) {
    return res.status(401).json({
      status: 'error',
      message: 'Unauthorized. Invalid admin passcode.'
    });
  }
  next();
};

/**
 * Admin Passcode Authentication Endpoint
 * POST /api/admin/login
 */
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body;
  const adminPass = process.env.ADMIN_PASSWORD || 'admin123';
  if (password === adminPass) {
    return res.json({
      status: 'success',
      message: 'Authentication successful.'
    });
  }
  res.status(401).json({
    status: 'error',
    message: 'Invalid passcode.'
  });
});

/**
 * Get all profiles - ADMIN ONLY
 * GET /api/profiles
 */
app.get('/api/profiles', authenticateAdmin, async (req, res) => {
  try {
    const profiles = await Profile.find({}).sort({ updatedAt: -1 });
    res.json({
      status: 'success',
      data: profiles
    });
  } catch (error) {
    console.error('List profiles error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve profiles.'
    });
  }
});

// --- ADMIN SHOPKEEPER MANAGEMENT ENDPOINTS ---

/**
 * Get all shopkeepers
 * GET /api/admin/shopkeepers
 */
app.get('/api/admin/shopkeepers', authenticateAdmin, async (req, res) => {
  try {
    const shopkeepers = await Shopkeeper.find({}).sort({ createdAt: -1 });
    res.json({
      status: 'success',
      data: shopkeepers
    });
  } catch (error) {
    console.error('List shopkeepers error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve shopkeepers.'
    });
  }
});

/**
 * Update Shopkeeper Status (Approve/Reject)
 * POST /api/admin/shopkeepers/:id/status
 */
app.post('/api/admin/shopkeepers/:id/status', authenticateAdmin, async (req, res) => {
  const { status } = req.body;
  if (!['pending', 'approved', 'rejected'].includes(status)) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid status value.'
    });
  }

  try {
    const shopkeeper = await Shopkeeper.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!shopkeeper) {
      return res.status(404).json({
        status: 'error',
        message: 'Shopkeeper not found.'
      });
    }

    res.json({
      status: 'success',
      message: `Shopkeeper status updated to ${status} successfully!`,
      data: shopkeeper
    });
  } catch (error) {
    console.error('Update shopkeeper status error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update shopkeeper status.'
    });
  }
});

/**
 * Delete a shopkeeper
 * DELETE /api/admin/shopkeepers/:id
 */
app.delete('/api/admin/shopkeepers/:id', authenticateAdmin, async (req, res) => {
  try {
    const result = await Shopkeeper.findByIdAndDelete(req.params.id);
    if (!result) {
      return res.status(404).json({
        status: 'error',
        message: 'Shopkeeper not found.'
      });
    }

    // Automatically delete all profiles created by this shopkeeper
    await Profile.deleteMany({ createdBy: result.mobileNo });

    res.json({
      status: 'success',
      message: 'Shopkeeper and their registered profiles deleted successfully!'
    });
  } catch (error) {
    console.error('Delete shopkeeper error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete shopkeeper.'
    });
  }
});

/**
 * Get a single profile by DB _id - ADMIN ONLY
 * GET /api/profiles/:id
 */
app.get('/api/profiles/:id', authenticateAdmin, async (req, res) => {
  try {
    const profile = await Profile.findById(req.params.id);
    if (!profile) {
      return res.status(404).json({
        status: 'error',
        message: 'Profile not found.'
      });
    }
    res.json({
      status: 'success',
      data: profile
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve profile.'
    });
  }
});

/**
 * Delete a profile by DB _id - ADMIN ONLY
 * DELETE /api/profiles/:id
 */
app.delete('/api/profiles/:id', authenticateAdmin, async (req, res) => {
  try {
    const result = await Profile.findByIdAndDelete(req.params.id);
    if (!result) {
      return res.status(404).json({
        status: 'error',
        message: 'Profile not found.'
      });
    }
    res.json({
      status: 'success',
      message: 'Profile deleted successfully!'
    });
  } catch (error) {
    console.error('Delete profile error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete profile.'
    });
  }
});

// Clean Admin route
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`TapFill server is running on http://localhost:${PORT}`);
  console.log(`Access the Data Entry Web Dashboard at http://localhost:${PORT}`);
});
