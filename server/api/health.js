module.exports = (req, res) => {
  res.status(200).json({ 
    status: 'ok', 
    service: 'fraud-detection-api',
    timestamp: new Date().toISOString()
  });
};
