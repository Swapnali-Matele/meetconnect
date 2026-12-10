import mongoose from 'mongoose'

export async function connectDB() {
  const mongoUri = process.env.MONGODB_URI

  if (!mongoUri?.trim()) {
    throw new Error('MONGODB_URI is missing. Add the MongoDB Atlas connection URI to server/.env.')
  }

  try {
    await mongoose.connect(mongoUri)
    console.log('MongoDB Atlas connected successfully.')
  } catch (error) {
    let message = 'Unable to connect to MongoDB Atlas.'

    if (error?.name === 'MongoServerSelectionError') {
      message = 'MongoDB connection timed out. Check Atlas network access and the database host.'
    } else if (error?.name === 'MongoParseError') {
      message = 'MongoDB URI is invalid. Check the Atlas connection string format.'
    } else if (error?.code === 8000) {
      message = 'MongoDB authentication failed. Check the database username and password.'
    }

    const errorName = error?.name || 'UnknownMongoError'
    const errorCode = error?.code === undefined ? 'not available' : String(error.code)
    const errorMessage = typeof error?.message === 'string'
      ? error.message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, '[MongoDB URI redacted]')
      : 'No error message available'

    throw new Error(`${message} MongoDB error name: ${errorName}; code: ${errorCode}; message: ${errorMessage}`)
  }
}
