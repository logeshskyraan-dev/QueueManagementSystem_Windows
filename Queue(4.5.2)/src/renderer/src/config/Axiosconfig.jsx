// axiosConfig.js

import axios from 'axios'

const baseURL = 'https://queue.skyraantech.com/dev';
// const baseURL = 'https://queue.skyraantech.com/backend ';
// const baseURL = 'http://localhost:5007'

const axiosInstance = axios.create({
  baseURL
})

export default axiosInstance
