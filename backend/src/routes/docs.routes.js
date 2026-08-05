// src/routes/docs.routes.js
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const yaml = require('yamljs');

const router = express.Router();
const swaggerDocument = yaml.load('./src/swagger.yaml'); // relative to project root

router.use('/', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

module.exports = router;
