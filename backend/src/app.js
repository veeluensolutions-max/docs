const express = require('express');
const cors = require('cors');
const logger = require('./utils/logger');

const app = express();

app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

// Middleware para logar requisições
app.use((req, res, next) => {
    logger.info(`${req.method} ${req.url}`);
    next();
});

// As rotas serão importadas e adicionadas no server.js ou aqui, conforme criarmos.
// const authRoutes = require('./routes/auth.routes');
// app.use('/api/auth', authRoutes);

module.exports = app;
