import { promises as fs } from "fs";

export async function writeJsonFile(filePath, data) {
  return new Promise(async (resolve, reject) => {
    try {
      const jsonString = JSON.stringify(data, null, 2);
      await fs.writeFile(filePath, jsonString, "utf8");
      resolve("success");
    } catch (error) {
      console.log(error);
      reject(error);
    }
  });
}

export async function readJsonFile(filePath) {
  const jsonData = await fs.readFile(filePath);
  return JSON.parse(jsonData.toString());
}
