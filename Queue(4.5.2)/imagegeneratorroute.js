import express from "express";
import axios from "axios";
import { configDotenv } from "dotenv";
import nodeHtmlToImage from "node-html-to-image";

configDotenv();
const router = express.Router();
const URL = "https://api.freepik.com/v1/ai/gemini-2-5-flash-image-preview";
const api_key = process.env.API_KEY;
// console.log(api_key);

function generateBirthdayCardHTML(data) {
  const palettes = {
    birthday_template_1: [
      {
        title: "#FF4081",
        message: "#40C4FF",
        name: "#FFC107",
        department: "#00E676",
        company: "#FF6E40",
      },

      {
        title: "#FF7043",
        message: "#FFD54F",
        name: "#8E24AA",
        department: "#0288D1",
        company: "#F06292",
      },

      {
        title: "#76FF03",
        message: "#00B0FF",
        name: "#FF4081",
        department: "#D500F9",
        company: "#FFEA00",
      },

      {
        title: "#F48FB1",
        message: "#81D4FA",
        name: "#AED581",
        department: "#CE93D8",
        company: "#FFF59D",
      },

      {
        title: "#1976D2",
        message: "#F57C00",
        name: "#43A047",
        department: "#D32F2F",
        company: "#FBC02D",
      },
    ],

    birthday_template_2: [
      {
        title: "#FFFFFF",
        message: "#E3F2FD",
        name: "#FFFF8D",
        department: "#B2FF59",
        company: "#FFD54F",
      },
      {
        title: "#F5F5F5",
        message: "#E1F5FE",
        name: "#FFF176",
        department: "#A5D6A7",
        company: "#FFECB3",
      },
      {
        title: "#FAFAFA",
        message: "#BBDEFB",
        name: "#FFF59D",
        department: "#C8E6C9",
        company: "#FFE082",
      },
      {
        title: "#FFFFFF",
        message: "#E0F7FA",
        name: "#FFF9C4",
        department: "#DCEDC8",
        company: "#FFE57F",
      },
      {
        title: "#F0F4C3",
        message: "#B3E5FC",
        name: "#FFF8E1",
        department: "#CCFF90",
        company: "#FFECB3",
      },
    ],

    birthday_template_3: [
      {
        title: "#C2185B",
        message: "#F48FB1",
        name: "#AD1457",
        department: "#8E24AA",
        company: "#FBC02D",
      },
      {
        title: "#E91E63",
        message: "#F06292",
        name: "#C2185B",
        department: "#BA68C8",
        company: "#FFD54F",
      },
      {
        title: "#D81B60",
        message: "#EC407A",
        name: "#AD1457",
        department: "#AB47BC",
        company: "#FFEB3B",
      },
      {
        title: "#F06292",
        message: "#F48FB1",
        name: "#E91E63",
        department: "#CE93D8",
        company: "#FDD835",
      },
      {
        title: "#F48FB1",
        message: "#F8BBD0",
        name: "#C2185B",
        department: "#8E24AA",
        company: "#FFF176",
      },
    ],

    birthday_template_4: [
      {
        title: "#E65100",
        message: "#FB8C00",
        name: "#F57C00",
        department: "#FFD54F",
        company: "#FFCA28",
      },
      {
        title: "#F57C00",
        message: "#FFB74D",
        name: "#E65100",
        department: "#FFE082",
        company: "#FFF176",
      },
      {
        title: "#FB8C00",
        message: "#FF9800",
        name: "#EF6C00",
        department: "#FFD740",
        company: "#FFCA28",
      },
      {
        title: "#FF7043",
        message: "#FF8A65",
        name: "#E64A19",
        department: "#FFE082",
        company: "#FFB300",
      },
      {
        title: "#FF9800",
        message: "#FFB74D",
        name: "#E65100",
        department: "#FFD54F",
        company: "#FFC107",
      },
    ],

    birthday_template_5: [
      {
        title: "#E040FB",
        message: "#00E5FF",
        name: "#BA68C8",
        department: "#FFEA00",
        company: "#E0E0E0",
      },
      {
        title: "#D500F9",
        message: "#18FFFF",
        name: "#9C27B0",
        department: "#FFEB3B",
        company: "#BDBDBD",
      },
      {
        title: "#AA00FF",
        message: "#00B0FF",
        name: "#7E57C2",
        department: "#FFFF00",
        company: "#E0E0E0",
      },
      {
        title: "#BA68C8",
        message: "#40C4FF",
        name: "#9C27B0",
        department: "#FFF176",
        company: "#BDBDBD",
      },
      {
        title: "#CE93D8",
        message: "#00E5FF",
        name: "#8E24AA",
        department: "#FFEA00",
        company: "#E0E0E0",
      },
    ],
  };

  const bgName = data.bg ? data.bg.split("/").pop().split(".")[0] : "";

  const themePalettes = palettes[bgName] || Object.values(palettes)[0];
  const palette =
    themePalettes[Math.floor(Math.random() * themePalettes.length)];

  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Birthday Card</title>
    <style>
      body {
        margin: 0;
        font-family: 'Poppins', sans-serif;
        height: 100vh;
        display: flex;
        justify-content: center;
        align-items: center;
        background: url("${data.bg}") center center no-repeat;
        background-size: 100% 100%;
        background-position : center;
        color: white;
      }
      .content {
        position: relative;
        text-align: center;
        padding: 20px;
        border-radius: 25px;
        min-width: 300px;
        min-height: 300px;
      }
      .logo {
        width: 130px;
        padding: 10px;
      }
      .logo-content {
        position: absolute;
        top: 20px;
        right: 40px;
        width: 150px;
        height: auto;
        background-color: #ffffff;
      }
      h1 {
        font-size: 65px;
        color: ${palette.title};
        text-shadow: 3px 3px 10px #000;
      }
      .message {
        color: ${palette.message};
        font-size: 28px;
      }
      .name {
        color: ${palette.name};
        font-size: 26px;
        padding-top: 15px;
        margin-bottom: 10px;
      }
      .dept {
        color: ${palette.department};
        font-size: 14px;
        padding-bottom: 80px;
        margin-top: 1px;
      }
      .companyName {
        color: ${palette.company};
      }
    </style>
  </head>
  <body class="content">
    <div class="logo-content">
      ${data.logo ? `<img src="${data.logo}" class="logo">` : ""}
    </div>
    <div>
      <h1>Happy Birthday!</h1>
      <p class="message">${data.message || "Wishing you a wonderful year ahead!"}</p>
      <p class="name">${data.name || "Your Name"}</p>
      <p class="dept">${data.department || "Your Department"}</p>
    </div>
  </body>
  </html>
  `;
}

function generateAnniversaryCardHTML(data) {
  const palettes = {
    anniversary_template_1: [
      {
        title: "#FFD740",
        message: "#FFF59D",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
      {
        title: "#FFC107",
        message: "#FFEB3B",
        name: "#FAFAFA",
        department: "#A0A0A0",
      },
      {
        title: "#FDD835",
        message: "#FFF176",
        name: "#E0E0E0",
        department: "#9E9E9E",
      },
      {
        title: "#FFCA28",
        message: "#FFECB3",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#E6B800",
        message: "#FFD740",
        name: "#F5F5F5",
        department: "#D0D0D0",
      },
    ],

    anniversary_template_2: [
      {
        title: "#FFD740",
        message: "#FFF59D",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
      {
        title: "#FFC107",
        message: "#FFEB3B",
        name: "#FAFAFA",
        department: "#A0A0A0",
      },
      {
        title: "#FDD835",
        message: "#FFF176",
        name: "#E0E0E0",
        department: "#9E9E9E",
      },
      {
        title: "#FFCA28",
        message: "#FFECB3",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#E6B800",
        message: "#FFD740",
        name: "#F5F5F5",
        department: "#D0D0D0",
      },
    ],

    anniversary_template_3: [
      {
        title: "#FFD740",
        message: "#FFF59D",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
      {
        title: "#FFC107",
        message: "#FFEB3B",
        name: "#FAFAFA",
        department: "#A0A0A0",
      },
      {
        title: "#FDD835",
        message: "#FFF176",
        name: "#E0E0E0",
        department: "#9E9E9E",
      },
      {
        title: "#FFCA28",
        message: "#FFECB3",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#E6B800",
        message: "#FFD740",
        name: "#F5F5F5",
        department: "#D0D0D0",
      },
    ],

    anniversary_template_4: [
      {
        title: "#FFD740",
        message: "#FFF59D",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
      {
        title: "#FFC107",
        message: "#FFEB3B",
        name: "#FAFAFA",
        department: "#A0A0A0",
      },
      {
        title: "#FDD835",
        message: "#FFF176",
        name: "#E0E0E0",
        department: "#9E9E9E",
      },
      {
        title: "#FFCA28",
        message: "#FFECB3",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#E6B800",
        message: "#FFD740",
        name: "#F5F5F5",
        department: "#D0D0D0",
      },
    ],
    anniversary_template_5: [
      {
        title: "#FFD740",
        message: "#FFF59D",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
      {
        title: "#FFC107",
        message: "#FFEB3B",
        name: "#FAFAFA",
        department: "#A0A0A0",
      },
      {
        title: "#FDD835",
        message: "#FFF176",
        name: "#E0E0E0",
        department: "#9E9E9E",
      },
      {
        title: "#FFCA28",
        message: "#FFECB3",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#E6B800",
        message: "#FFD740",
        name: "#F5F5F5",
        department: "#D0D0D0",
      },
    ],
    anniversary_template_6: [
      {
        title: "#FFD700",
        message: "#FFF8E1",
        name: "#FFFFFF",
        department: "#FFE082",
        company: "#FFF59D",
      },
      {
        title: "#FFC107",
        message: "#FFF9C4",
        name: "#FAFAFA",
        department: "#FFECB3",
        company: "#FFEB3B",
      },
      {
        title: "#FFEB3B",
        message: "#FFFDE7",
        name: "#FFFFFF",
        department: "#FFE082",
        company: "#FFF176",
      },
      {
        title: "#FFD54F",
        message: "#FFFDE7",
        name: "#FFFFFF",
        department: "#FFECB3",
        company: "#FFE57F",
      },
      {
        title: "#FBC02D",
        message: "#FFF9C4",
        name: "#FFFFFF",
        department: "#FFE082",
        company: "#FFF59D",
      },
    ],
    anniversary_template_7: [
      {
        title: "#FFD740",
        message: "#FFF59D",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
      {
        title: "#FFC107",
        message: "#FFEB3B",
        name: "#FAFAFA",
        department: "#A0A0A0",
      },
      {
        title: "#FDD835",
        message: "#FFF176",
        name: "#E0E0E0",
        department: "#9E9E9E",
      },
      {
        title: "#FFCA28",
        message: "#FFECB3",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#E6B800",
        message: "#FFD740",
        name: "#F5F5F5",
        department: "#D0D0D0",
      },
    ],
  };

  const bgName = data.bg ? data.bg.split("/").pop().split(".")[0] : "";

  const themePalettes = palettes[bgName] || Object.values(palettes)[0];
  const palette =
    themePalettes[Math.floor(Math.random() * themePalettes.length)];

  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Anniversary Card</title>
    <style>
      body {
        margin: 0;
        font-family: 'Poppins', sans-serif;
        height: 100vh;
        display: flex;
        justify-content: center;
        align-items: center;
        background: url("${data.bg}") center center no-repeat;
        background-size: 100% 100%;
        background-position: center;
        color: white;
      }
      .content {
        position: relative;
        text-align: center;
        padding: 40px;
        border-radius: 25px;
        min-width: 300px;
        min-height: 300px;
      }
      .logo {
        width: 130px;
        padding: 10px;
      }
      .logo-content {
        position: absolute;
        top: 20px;
        right: 40px;
        width: 150px;
        height: auto;
        background-color: #ffffff;
      }
      h1 {
        font-size: 65px;
        color: ${palette.title};
        text-shadow: 3px 3px 10px #000;
      }
      p {
        font-size: 28px;
        color: ${palette.message};
        margin: 10px 0;
      }
      .name {
        color: ${palette.name};
        font-size: 32px;
        padding-top: 10px;
      }
      .years {
        color: ${palette.department};
        font-size: 22px;
        margin-top: 5px;
      }
      .companyName {
        color: ${palette.company};
        font-size: 20px;
        margin-top: 10px;
      }
    </style>
  </head>
  <body class="content">
    <div class="logo-content">
      ${data.logo ? `<img src="${data.logo}" class="logo">` : ""}
    </div>
    <div>
      <h1>${data.name || "Employee Name"}</h1>
      <p class="years">Celebrating ${data.years || "5"} Years of Dedication & Excellence</p>
      ${data.message ? `<p>${data.message}</p>` : ""}
      ${data.companyName ? `<p class="companyName">From ${data.companyName}</p>` : ""}
    </div>
  </body>
  </html>
  `;
}

function generateFestivalCardHTML(data) {
  const palettes = {
    deepavali_template_1: [
      {
        title: "#FFB300",
        message: "#FF6F61",
        name: "#FFF8E1",
        department: "#B0BEC5",
      },
      {
        title: "#FFD700",
        message: "#FFAB91",
        name: "#FAFAFA",
        department: "#9E9E9E",
      },
      {
        title: "#FF6D00",
        message: "#FFE082",
        name: "#F3E5F5",
        department: "#757575",
      },
      {
        title: "#FBC02D",
        message: "#FF7043",
        name: "#FFFFFF",
        department: "#90A4AE",
      },
      {
        title: "#FFA000",
        message: "#FFF59D",
        name: "#F5F5F5",
        department: "#C0C0C0",
      },
    ],
    deepavali_template_2: [
      {
        title: "#FFB300",
        message: "#FF6F61",
        name: "#FFF8E1",
        department: "#B0BEC5",
      },
      {
        title: "#FFD700",
        message: "#FFAB91",
        name: "#FAFAFA",
        department: "#9E9E9E",
      },
      {
        title: "#FF6D00",
        message: "#FFE082",
        name: "#F3E5F5",
        department: "#757575",
      },
      {
        title: "#FBC02D",
        message: "#FF7043",
        name: "#FFFFFF",
        department: "#90A4AE",
      },
      {
        title: "#FFA000",
        message: "#FFF59D",
        name: "#F5F5F5",
        department: "#C0C0C0",
      },
    ],
    deepavali_template_3: [
      {
        title: "#FFB300",
        message: "#FF6F61",
        name: "#FFF8E1",
        department: "#B0BEC5",
      },
      {
        title: "#FFD700",
        message: "#FFAB91",
        name: "#FAFAFA",
        department: "#9E9E9E",
      },
      {
        title: "#FF6D00",
        message: "#FFE082",
        name: "#F3E5F5",
        department: "#757575",
      },
      {
        title: "#FBC02D",
        message: "#FF7043",
        name: "#FFFFFF",
        department: "#90A4AE",
      },
      {
        title: "#FFA000",
        message: "#FFF59D",
        name: "#F5F5F5",
        department: "#C0C0C0",
      },
    ],
    deepavali_template_4: [
      {
        title: "#FFB300",
        message: "#FF6F61",
        name: "#FFF8E1",
        department: "#B0BEC5",
      },
      {
        title: "#FFD700",
        message: "#FFAB91",
        name: "#FAFAFA",
        department: "#9E9E9E",
      },
      {
        title: "#FF6D00",
        message: "#FFE082",
        name: "#F3E5F5",
        department: "#757575",
      },
      {
        title: "#FBC02D",
        message: "#FF7043",
        name: "#FFFFFF",
        department: "#90A4AE",
      },
      {
        title: "#FFA000",
        message: "#FFF59D",
        name: "#F5F5F5",
        department: "#C0C0C0",
      },
    ],
    pongal_template_1: [
      {
        title: "#FFB300",
        message: "#FF6F61",
        name: "#FFF8E1",
        department: "#B0BEC5",
      },
      {
        title: "#FFD700",
        message: "#FFAB91",
        name: "#FAFAFA",
        department: "#9E9E9E",
      },
      {
        title: "#FF6D00",
        message: "#FFE082",
        name: "#F3E5F5",
        department: "#757575",
      },
      {
        title: "#FBC02D",
        message: "#FF7043",
        name: "#FFFFFF",
        department: "#90A4AE",
      },
      {
        title: "#FFA000",
        message: "#FFF59D",
        name: "#F5F5F5",
        department: "#C0C0C0",
      },
    ],
    pongal_template_2: [
      {
        title: "#FFB300",
        message: "#FF6F61",
        name: "#FFF8E1",
        department: "#B0BEC5",
      },
      {
        title: "#FFD700",
        message: "#FFAB91",
        name: "#FAFAFA",
        department: "#9E9E9E",
      },
      {
        title: "#FF6D00",
        message: "#FFE082",
        name: "#F3E5F5",
        department: "#757575",
      },
      {
        title: "#FBC02D",
        message: "#FF7043",
        name: "#FFFFFF",
        department: "#90A4AE",
      },
      {
        title: "#FFA000",
        message: "#FFF59D",
        name: "#F5F5F5",
        department: "#C0C0C0",
      },
    ],
    pongal_template_3: [
      {
        title: "#FFB300",
        message: "#FF6F61",
        name: "#FFF8E1",
        department: "#B0BEC5",
      },
      {
        title: "#FFD700",
        message: "#FFAB91",
        name: "#FAFAFA",
        department: "#9E9E9E",
      },
      {
        title: "#FF6D00",
        message: "#FFE082",
        name: "#F3E5F5",
        department: "#757575",
      },
      {
        title: "#FBC02D",
        message: "#FF7043",
        name: "#FFFFFF",
        department: "#90A4AE",
      },
      {
        title: "#FFA000",
        message: "#FFF59D",
        name: "#F5F5F5",
        department: "#C0C0C0",
      },
    ],
    eid_template_1: [
      {
        title: "#1B5E20",
        message: "#FFEB3B",
        name: "#E0F7FA",
        department: "#9E9E9E",
      },
      {
        title: "#388E3C",
        message: "#FFE082",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#43A047",
        message: "#FFF59D",
        name: "#F3E5F5",
        department: "#757575",
      },
      {
        title: "#2E7D32",
        message: "#FFD740",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
      {
        title: "#66BB6A",
        message: "#FFECB3",
        name: "#F5F5F5",
        department: "#A0A0A0",
      },
    ],
    eid_template_2: [
      {
        title: "#1B5E20",
        message: "#FFEB3B",
        name: "#E0F7FA",
        department: "#9E9E9E",
      },
      {
        title: "#388E3C",
        message: "#FFE082",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#43A047",
        message: "#FFF59D",
        name: "#F3E5F5",
        department: "#757575",
      },
      {
        title: "#2E7D32",
        message: "#FFD740",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
      {
        title: "#66BB6A",
        message: "#FFECB3",
        name: "#F5F5F5",
        department: "#A0A0A0",
      },
    ],
    eid_template_3: [
      {
        title: "#1B5E20",
        message: "#FFEB3B",
        name: "#E0F7FA",
        department: "#9E9E9E",
      },
      {
        title: "#388E3C",
        message: "#FFE082",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#43A047",
        message: "#FFF59D",
        name: "#F3E5F5",
        department: "#757575",
      },
      {
        title: "#2E7D32",
        message: "#FFD740",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
      {
        title: "#66BB6A",
        message: "#FFECB3",
        name: "#F5F5F5",
        department: "#A0A0A0",
      },
    ],
    christmas_template_1: [
      {
        title: "#D32F2F",
        message: "#81C784",
        name: "#FFFFFF",
        department: "#757575",
      },
      {
        title: "#388E3C",
        message: "#FFCDD2",
        name: "#FAFAFA",
        department: "#A0A0A0",
      },
      {
        title: "#FBC02D",
        message: "#BBDEFB",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#C2185B",
        message: "#FFF9C4",
        name: "#FFFFFF",
        department: "#9E9E9E",
      },
      {
        title: "#1976D2",
        message: "#FFE0B2",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
    ],
    christmas_template_2: [
      {
        title: "#D32F2F",
        message: "#81C784",
        name: "#FFFFFF",
        department: "#757575",
      },
      {
        title: "#388E3C",
        message: "#FFCDD2",
        name: "#FAFAFA",
        department: "#A0A0A0",
      },
      {
        title: "#FBC02D",
        message: "#BBDEFB",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#C2185B",
        message: "#FFF9C4",
        name: "#FFFFFF",
        department: "#9E9E9E",
      },
      {
        title: "#1976D2",
        message: "#FFE0B2",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
    ],
    christmas_template_3: [
      {
        title: "#D32F2F",
        message: "#81C784",
        name: "#FFFFFF",
        department: "#757575",
      },
      {
        title: "#388E3C",
        message: "#FFCDD2",
        name: "#FAFAFA",
        department: "#A0A0A0",
      },
      {
        title: "#FBC02D",
        message: "#BBDEFB",
        name: "#FFFFFF",
        department: "#C0C0C0",
      },
      {
        title: "#C2185B",
        message: "#FFF9C4",
        name: "#FFFFFF",
        department: "#9E9E9E",
      },
      {
        title: "#1976D2",
        message: "#FFE0B2",
        name: "#FFFFFF",
        department: "#BDBDBD",
      },
    ],
  };

  const bgName = data.bg ? data.bg.split("/").pop().split(".")[0] : "";
  const themePalettes = palettes[bgName] || Object.values(palettes)[0];
  const palette =
    themePalettes[Math.floor(Math.random() * themePalettes.length)];

  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Festival Card</title>
    <style>
      body {
        margin: 0;
        font-family: 'Poppins', sans-serif;
        height: 100vh;
        display: flex;
        justify-content: center;
        align-items: center;
        background: url("${data.bg || ""}") center center no-repeat;
        background-size: cover;
        color: white;
      }
      .content {
        position: relative;
        text-align: center;
        padding: 40px;
        border-radius: 20px;
        min-width: 300px;
        min-height: 300px;
      }
      .logo {
        width: 130px;
        padding: 10px;
      }
      .logo-content {
        position: absolute;
        top: 20px;
        right: 40px;
        width: 150px;
        height: auto;
        background-color: #ffffff;
      }
      h1 {
        font-size: 50px;
        color: ${palette.title};
        text-shadow: 2px 2px 8px #000;
      }
      p {
        font-size: 25px;
        color: ${palette.message};
        margin: 10px 0;
      }
      .name {
        color: ${palette.name};
        font-size: 32px;
        padding-top: 10px;
      }
      .companyName {
        color: ${palette.company};
        font-size: 22px;
        margin-top: 10px;
      }
    </style>
  </head>
  <body class="content">
    <div class="logo-content">
      ${data.logo ? `<img src="${data.logo}" class="logo">` : ""}
    </div>
    <div>
      <h1>${data.festivalName === "Christmas" ? "Merry" : "Happy"} ${data.festivalName || data.event || "Festival"}</h1>
      ${data.message ? `<p>${data.message}</p>` : ""}
      ${data.companyName ? `<p class="companyName">From ${data.companyName}</p>` : ""}
    </div>
  </body>
  </html>
  `;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const posterTemplate = (data) => {
  const eventType = data.event.toLowerCase();
  let html = "";

  const baseBodyStyle = `
    margin: 0;
    font-family: 'Poppins', sans-serif;
    height: 100vh;
    // width: 1080px;
    display: flex;
    justify-content: center;
    align-items: center;
    background: url("${data.bg}") center/cover no-repeat;
    background-size: cover;
    background-position: center;
    color: white;
  `;

  const baseContentStyle = `
    position: relative;
    text-align: center;
    padding: 40px;
    border-radius: 25px;
    min-width: 300px;
    min-height: 300px;
  `;

  const baseLogoStyle = `
    width: 130px;
            padding: 10px;
  `;

  switch (eventType) {
    case "birthday":
      html = generateBirthdayCardHTML(data);
      break;

    case "anniversary":
      html = generateAnniversaryCardHTML(data);
      break;

    case "festival":
    case "event":
      html = generateFestivalCardHTML(data);
      break;

    default:
      html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${data.event} Card</title>
        <style>
          body { ${baseBodyStyle} }
          .content { ${baseContentStyle} }
          h1 { font-size: 45px; color: #FF4500; text-shadow: 3px 3px 10px #000; }
          p { font-size: 25px; color: #FFFACD; margin: 10px 0; }
        </style>
      </head>
      <body  class="content">
        <div class="content">
          <h1>${data.event}</h1>
          <p>${data.message || ""}</p>
        </div>
      </body>
      </html>
      `;
  }

  return html;
};

async function generateImage(prompt) {
  const { data } = await axios.post(
    URL,
    { prompt },
    {
      headers: {
        "x-freepik-api-key": api_key,
        "Content-Type": "application/json",
      },
    },
  );
  console.log(data);
  const taskId = data?.data?.task_id;
  if (!taskId) throw new Error("No task_id returned");

  for (let i = 0; i < 10; i++) {
    await sleep(3000);
    const res = await axios.get(`${URL}/${taskId}`, {
      headers: { "x-freepik-api-key": api_key },
    });

    const status = res.data.data.status;
    if (status === "COMPLETED") {
      const img = res.data.data.generated?.[0];
      return img;
    }
    if (status === "FAILED") throw new Error("Image generation failed");
  }

  throw new Error("Image generation timeout");
}

router.post("/generate-ai-poster", async (req, res) => {
  try {
    const {
      event,
      name,
      anniversary_year,
      message,
      companyName,
      date,
      festivalName,
    } = req.body;

    if (!event) {
      return res.status(400).json({ error: "Event type is required." });
    }

    const eventType = event.toLowerCase();

    switch (eventType) {
      case "birthday":
        if (!name)
          return res
            .status(400)
            .json({ error: "Employee name is required for birthday posters." });
        break;

      case "anniversary":
        if (!name || !anniversary_year)
          return res.status(400).json({
            error:
              "Both employee name and anniversary_year are required for work anniversary posters.",
          });
        break;

      case "achievement":
        if (!name || !message)
          return res.status(400).json({
            error:
              "Employee name and achievement message are required for achievement posters.",
          });
        break;

      case "announcement":
        if (!companyName || !message)
          return res.status(400).json({
            error:
              "Company name and announcement message are required for announcement posters.",
          });
        break;

      case "festival":
      case "event":
        if (!companyName || !festivalName)
          return res.status(400).json({
            error:
              "Company name and festival/event name are required for festival/event posters.",
          });
        break;

      default:
        return res.status(400).json({ error: `Unknown event type: ${event}` });
    }

    let prompt = "";

    switch (eventType) {
      case "birthday":
        prompt = `
Create a modern, square poster (1:1 ratio) to celebrate the birthday of ${name} from ${companyName || "our company"} on ${date || "today"}.
- Text: "Happy Birthday ${name}!"
- Subtext: "Best wishes from ${companyName || "the team"}"
- Dynamic, lively color palette (AI chosen)
- Include balloons, confetti, ribbons, sparkles
- Clean, cheerful, modern style suitable for a tech brand
${message ? `Extra message: "${message}"` : ""}
        `;
        break;

      case "anniversary":
        prompt = `
Create an elegant square poster (1:1 ratio) for ${name}'s ${anniversary_year}-year work anniversary at ${companyName || "our company"}.
- Text: "Celebrating ${anniversary_year} Years of Dedication & Excellence"
- Artistically highlight the number "${anniversary_year}"
- Dynamic sophisticated palette (gradients, metallic tones)
- Subtle celebration visuals like ribbons, sparkles
${message ? `Extra message: "${message}"` : ""}
        `;
        break;

      case "achievement":
        prompt = `
Design a bold square poster (1:1 ratio) to recognize ${name}'s achievement at ${companyName || "our company"}.
- Message: "${message}"
- Prominent display of ${name}'s name
- Dynamic success palette (gold, blue, or AI-selected)
- Abstract energy lines, light flares, or glow effects
- Professional and motivational layout
        `;
        break;

      case "announcement":
        prompt = `
Create a clean, tech-styled square poster (1:1 ratio) for ${companyName}'s announcement.
- Title: "${message?.split(".")[0] || "Exciting Announcement"}"
- Body: "${message}"
- Corporate dynamic colors (AI-generated)
- Minimal abstract shapes or gradient backgrounds
- Clear text hierarchy and readability
        `;
        break;

      case "festival":
      case "event":
        prompt = `
Create a vibrant, festive square digital poster (1:1 ratio) for ${companyName || "our company"} celebrating ${message || "a special occasion"}.
- Message: "Happy ${festivalName} from ${companyName}"
- Dynamic cultural palette (AI-selected, no fixed colors)
- Decorative elements: lights, patterns, fireworks and your choice
- Joyful yet professional tone
        `;
        break;
    }

    const imageUrl = await generateImage(prompt);

    res.json({
      success: true,
      image: imageUrl,
      prompt,
    });
  } catch (err) {
    console.error("❌ Error generating poster:", err.message);
    res.status(500).json({ error: err.message });
  }
});

router.post("/generate-poster", async (req, res) => {
  try {
    const { event, name, companyName, festivalName, message, years, bg, logo } =
      req.body;

    if (!event) {
      return res.status(400).json({ error: "Event type is required." });
    }

    const eventType = event.toLowerCase();

    switch (eventType) {
      case "birthday":
        if (!name || !companyName) {
          return res.status(400).json({
            error: "Employee name or message is required for birthday posters.",
          });
        }
        break;

      case "anniversary":
        if (!name || !years) {
          return res.status(400).json({
            error:
              "Employee name and anniversary years are required for work anniversary posters.",
          });
        }
        break;

      case "festival":
      case "event":
        if (!companyName || !festivalName) {
          return res.status(400).json({
            error:
              "Company name and festival/event name are required for festival/event posters.",
          });
        }
        break;

      default:
        return res.status(400).json({ error: `Unknown event type: ${event}` });
    }

    const html = posterTemplate(req.body);
    console.log(html);
    const imageBuffer = await nodeHtmlToImage({
      html: html,
      type: "png",
      quality: 100,
    });

    res.setHeader("Content-Type", "image/png");
    res.send(imageBuffer);
  } catch (err) {
    console.error("❌ Error generating poster:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
