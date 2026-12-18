import User from "../model/User.ts"
import Joi from "joi";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const registerSchema= Joi.object({
    username: Joi.string().trim().min(3).max(30).required().messages({
    "string.base": "Username must be a text value",
    // "string.alphanum": "Username must only contain letters and numbers",
    "string.empty": "Username is required",
    "string.min": "Username must be at least 3 characters",
    "string.max": "Username cannot be more than 30 characters",
  }),
   
  email: Joi.string()
    .trim()
    .lowercase()
    .email({ tlds: { allow: false } })
    .required()
    .messages({
      "string.email": "Enter a valid email address",
      "string.empty": "Email is required",
    }),

  password: Joi.string().min(6).required().messages({
    "string.min": "Password must be at least 6 characters long",
    "string.empty": "Password is required",
  }),
})


const loginSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email({ tlds: { allow: false } })
    .required()
    .messages({
      "string.email": "Enter a valid email address",
      "string.empty": "Email is required",
    }),
  password: Joi.string().required().messages({
    "string.empty": "Password is required",
  }),
});

const register= async (req:any,res:any)=>{
    try{
       const data=req.body
       const {error, value}= registerSchema.validate(data,{
        allowUnknown:true,
        abortEarly:false,
       })

       if(error){
        return res.status(400).json({
            success:false,
            message:error.details[0]?.message
        })
       }
       const existingUser=await User.findOne({email:value.email});
       if(existingUser){
        return res.status(400).json({
            success:false,
            message:"User already exists"
        })
       }

       const saltrounds=10;
       const hash= bcrypt.hashSync(value.password, saltrounds);

       const user= await User.create({...value, password:hash})
      const { password, ...userWithoutPassword } = user.toObject();

      const jwtSecret = process.env.JWT_SECRET || "resumex-dev-secret";
      const token = jwt.sign(
        {
          id: user._id,
          username: user.username,
          email: user.email,
        },
        jwtSecret,
        {
          expiresIn: "7d",
        }
      );
      res.status(200).json({
        success:true,
        message:"User registered successfully",
        token:token,
        user:userWithoutPassword
      })
    }catch(err){
        return res.status(500).json({
            success:false,
            message:"error creating account"})
    }
} 


const login= async (req:any,res:any)=>{
    try{
        const data=req.body
        const {error,value}= loginSchema.validate(data,{
            allowUnknown:true,
            abortEarly:false,
        })
        if(error){
            return res.status(400).json({
                success:false,
                message:error.details[0]?.message
            })
        }
        const user=await User.findOne({email:value.email})
        if(!user){
            return res.status(400).json({
                success:false,
                message:"Invalid email or password"
            })
        }
        const correctPass=await bcrypt.compare(value.password,user.password)
        if(!correctPass){
            return res.status(400).json({
                success:false,
                message:"Invalid email or password"
            })
        }
        const tokenPayload= {
            username:user.username,
            email:user.email,
            id:user._id,
        }
        const jwtSecret = process.env.JWT_SECRET || "resumex-dev-secret";
        const token= jwt.sign(tokenPayload, jwtSecret,{
            expiresIn:"7d"
        })

        res.status(200).json({
      success: true,
      message: "Login successful",
      token: token,
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
      }
      })

    }catch(err){
        return res.status(500).json({
            success:false,
            message:"error logging in"})
    }
}

const me = async (req: any, res: any) => {
    return res.status(200).json({
        success: true,
        user: req.user,
    });
};

export default {
    register, login, me
}