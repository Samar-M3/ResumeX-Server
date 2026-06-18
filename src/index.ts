import express from "express";
import dotenv from "dotenv"
const app= express();
dotenv.config();

const PORT= process.env.port || 5000
app.get("/", (req,res)=>{
    res.send("Server running!");
})

app.listen(PORT, ()=>{
    console.log(`Server running on port ${PORT}`)
})