import React, { useContext } from 'react'
import Nav from '../component/Nav'
import Sidebar from '../component/Sidebar'
import uploadImage from "../assets/uploadImage.png"
import { useState } from 'react'
import { AuthDataContext } from '../context/AuthContext'
import axios from 'axios'
function Add() {
  let [image1,setImage1]=useState(false)
  let [image2,setImage2]=useState(false)
  let [image3,setImage3]=useState(false)
  let [image4,setImage4]=useState(false)
  let [name,setName]=useState("")
  let [description,setDescription]=useState("")
  let [category,setCategory]=useState("Men")
  let [price,setPrice]=useState("")
  let [subCategory,setSubCategory]=useState("TopWear")
  let [bestSeller,setBestSeller]=useState(false)
  let [sizes,setSizes]=useState([])
  let [stock,setStock]=useState("10")
  let [loading,setLoading]=useState(false)
  let [errorMsg,setErrorMsg]=useState("")
  let [successMsg,setSuccessMsg]=useState("")
  let {serverUrl}=useContext(AuthDataContext)
  const handleAddProduct=async(e)=>{
    e.preventDefault()
    const formElement = e.currentTarget
    setErrorMsg("")
    setSuccessMsg("")

    const trimmedName = name.trim()
    const trimmedDesc = description.trim()
    const parsedPrice = Number(price)
    const parsedStock = stock === "" ? 0 : Number(stock)

    if (trimmedName.length < 2) {
      setErrorMsg("Product name must be at least 2 characters.")
      return
    }
    if (trimmedDesc.length < 5) {
      setErrorMsg("Product description must be at least 5 characters.")
      return
    }
    if (Number.isNaN(parsedPrice) || parsedPrice <= 0) {
      setErrorMsg("Please enter a valid positive product price.")
      return
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setErrorMsg("Initial stock must be a non-negative whole number.")
      return
    }

    const baseUrl = String(serverUrl || "").replace(/\/+$/, "")
    const endpoint = `${baseUrl}/api/product/addProduct`

    try {
      setLoading(true)
      let formData=new FormData()
      formData.append("name",trimmedName)
      formData.append("description",trimmedDesc)
      formData.append("price",String(parsedPrice))
      formData.append("stock",String(parsedStock))
      formData.append("category",category)
      formData.append("subCategory",subCategory)
      formData.append("bestSeller",String(Boolean(bestSeller)))
      formData.append("sizes",JSON.stringify(sizes))
      if (image1) formData.append("image1",image1)
      if (image2) formData.append("image2",image2)
      if (image3) formData.append("image3",image3)
      if (image4) formData.append("image4",image4)

      if (import.meta.env.DEV) {
        console.debug("[Admin Add] Submitting product to:", endpoint, {
          name: trimmedName,
          price: parsedPrice,
          stock: parsedStock,
          category,
          subCategory,
          bestSeller: Boolean(bestSeller),
          imagesSelected: [image1, image2, image3, image4].filter(Boolean).length,
        })
      }

      let result=await axios.post(endpoint,formData,{withCredentials:true})
      const savedProduct = result.data?.product

      if(result.data?.success && savedProduct?._id){
        if (import.meta.env.DEV) {
          console.debug("[Admin Add] Product persisted:", {
            status: result.status,
            id: savedProduct._id,
            productStatus: savedProduct.status,
            stock: savedProduct.stock,
            bestSeller: savedProduct.bestSeller,
            imagesCount: Array.isArray(savedProduct.images) ? savedProduct.images.length : 0,
          })
        }
        const statusNote =
          savedProduct.status === "out_of_stock"
            ? " Note: saved as 'out_of_stock' because stock is 0, so it will stay hidden from active listings until restocked."
            : ""
        setSuccessMsg(`Product '${savedProduct.name}' saved (ID: ${savedProduct._id}, status: ${savedProduct.status}, stock: ${savedProduct.stock}).${statusNote}`)
        setName("")
        setDescription("")
        setCategory("Men")
        setPrice("")
        setStock("10")
        setSubCategory("TopWear")
        setBestSeller(false)
        setSizes([])
        setImage1(false)
        setImage2(false)
        setImage3(false)
        setImage4(false)
        formElement?.reset()
      } else {
        setErrorMsg(result.data?.message || "Server did not confirm product creation. Please verify the product list.")
      }
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("[Admin Add] Failed to save product:", {
          endpoint,
          status: error.response?.status,
          message: error.response?.data?.message || error.message,
        })
      }
      setErrorMsg(error.response?.data?.message || "Failed to add product. Please try again.")
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className='w-[100vw] min-h-[100vh] bg-gradient-to-l from-[black] to-[#1d3a3a] text-[white] overflow-x-hidden relative'>
      <Nav/>
      <Sidebar/>
      <div className='bottom-[5%] w-[82%] h-[100%] flex items-center justify-start overflow-x-hidden absolute right-0'>
        <form onSubmit={handleAddProduct} action="" className='w-[100%] md:w-[90%] h-[100%] mt-[70px] flex flex-col gap-[30px] py-[60px] px-[30px] md:px-[60px]'>
          <div className='w-full max-w-[400px] text-[25px] md:text-[40px] text-[white] mt-[20px]'>Add Product Page</div>
          {errorMsg && (
            <div className='w-[80%] p-3 bg-red-950/80 border border-red-500 text-red-200 text-sm rounded-lg'>{errorMsg}</div>
          )}
          {successMsg && (
            <div className='w-[80%] p-3 bg-emerald-950/80 border border-emerald-500 text-emerald-200 text-sm rounded-lg'>{successMsg}</div>
          )}
          <div className='w-[80%] h-[130px] flex items-start justify-center flex-col mt-[20px] gap-[10px]'>
            <p className='text-[20px] md:text-[25px] font-semibold'>Upload Images</p>
            <div className='w-[100%] h-[100%] flex items-center justify-start'>
              <label htmlFor="image1" className='w-[65px] h-[65px] md:w-[100px] md:h-[100px] cursor-pointer hover:border-[#12b6cb]'>
                <img src={!image1?uploadImage:URL.createObjectURL(image1)} alt="Product image 1" className='w-[80%] h-[80%] rounded-lg shadow-2xl hover:border-[#1f321f] border-[2px]' />
                <input type="file" accept="image/*" id='image1' hidden onChange={(e)=>setImage1(e.target.files[0])}/>
              </label>
              <label htmlFor="image2" className='w-[65px] h-[65px] md:w-[100px] md:h-[100px] cursor-pointer hover:border-[#12b6cb]'>
                <img src={!image2?uploadImage:URL.createObjectURL(image2)} alt="Product image 2" className='w-[80%] h-[80%] rounded-lg shadow-2xl hover:border-[#1f321f] border-[2px]' />
                <input type="file" accept="image/*" id='image2' hidden onChange={(e)=>setImage2(e.target.files[0])}/>
              </label>
              <label htmlFor="image3" className='w-[65px] h-[65px] md:w-[100px] md:h-[100px] cursor-pointer hover:border-[#12b6cb]'>
                <img src={!image3?uploadImage:URL.createObjectURL(image3)} alt="Product image 3" className='w-[80%] h-[80%] rounded-lg shadow-2xl hover:border-[#1f321f] border-[2px]' />
                <input type="file" accept="image/*" id='image3' hidden onChange={(e)=>setImage3(e.target.files[0])}/>
              </label>
              <label htmlFor="image4" className='w-[65px] h-[65px] md:w-[100px] md:h-[100px] cursor-pointer hover:border-[#12b6cb]'>
                <img src={!image4?uploadImage:URL.createObjectURL(image4)} alt="Product image 4" className='w-[80%] h-[80%] rounded-lg shadow-2xl hover:border-[#1f321f] border-[2px]' />
                <input type="file" accept="image/*" id='image4' hidden onChange={(e)=>setImage4(e.target.files[0])}/>
              </label>
            </div>
          </div>
          <div className='w-[80%] h-[100px] flex items-start justify-center flex-col gap-[10px]'>
            <p className='text-[20px] md:text-[25px] font-semibold'>
              Product Name
            </p>
            <input required type="text" placeholder='Type Here' onChange={(e)=>setName(e.target.value)} value={name} className='w-[600px] max-w-[98%] h-[40px] rounded-lg hover:border-[#41a7ae] border-[2px] bg-slate-600 px-[20px] text-[18px] placeholder:text-gray-400 ' />
          </div>
          <div className='w-[80%] flex items-start justify-center flex-col gap-[10px]'>
            <p className='text-[20px] md:text-[25px] font-semibold'>
              Product Description
            </p>
            <textarea required onChange={(e)=>setDescription(e.target.value)} value={description} placeholder='Type Here' className='w-[600px] h-[100px] max-w-[98%] rounded-lg hover:border-[#41a7ae] border-[2px] bg-slate-600 px-[20px] text-[18px] placeholder:text-gray-400 py-[10px]' />
          </div>
          <div className='w-[80%] flex items-center gap-[10px] flex-wrap'>
            <div className='md:w-[45%] w-[100%] flex items-start sm:justify-center flex-col gap-[10px]'>
              <p className='text-[20px] md:text-[25px] font-semibold w-[100%]'>
                Product Category
              </p>
              <select name="" id="" onChange={(e)=>setCategory(e.target.value)} value={category} className='bg-slate-600 w-[60%] px-[10px] py-[7px] rounded-lg hover:border-[#329eac] border-[2px]'>
                <option value="Men">Men</option>
                <option value="Women">Women</option>
                <option value="Kids">Kids</option>
              </select>
            </div>
            <div className='md:w-[45%] w-[100%] flex items-start sm:justify-center flex-col gap-[10px]'>
              <p className='text-[20px] md:text-[25px] font-semibold w-[100%]'>
                Sub-Category
              </p>
              <select name="" id="" onChange={(e)=>setSubCategory(e.target.value)} value={subCategory} className='bg-slate-600 w-[60%] px-[10px] py-[7px] rounded-lg hover:border-[#329eac] border-[2px]'>
                <option value="TopWear">Top Wear</option>
                <option value="BottomWear">Bottom Wear</option>
                <option value="WinterWear">Winter Wear</option>
              </select>
            </div>
          </div>
          <div className='w-[80%] flex items-center gap-[20px] flex-wrap'>
            <div className='md:w-[45%] w-[100%] flex items-start flex-col gap-[10px]'>
              <p className='text-[20px] md:text-[25px] font-semibold'>
                Product Price
              </p>
              <input required min="1" step="0.01" type="number" onChange={(e)=>setPrice(e.target.value)} value={price} placeholder='₹ 2000' className='w-full h-[40px] rounded-lg hover:border-[#41a7ae] border-[2px] bg-slate-600 px-[20px] text-[18px] placeholder:text-gray-400 ' />
            </div>
            <div className='md:w-[45%] w-[100%] flex items-start flex-col gap-[10px]'>
              <p className='text-[20px] md:text-[25px] font-semibold'>
                Initial Stock
              </p>
              <input required min="0" step="1" type="number" onChange={(e)=>setStock(e.target.value)} value={stock} placeholder='10' className='w-full h-[40px] rounded-lg hover:border-[#41a7ae] border-[2px] bg-slate-600 px-[20px] text-[18px] placeholder:text-gray-400 ' />
            </div>
          </div>
          <div className='w-[80%] h-[220px] md:h-[100px] flex items-start justify-center flex-col gap-[10px] py-[10px] md:py-[0px]'>
            <p className='text-[20px] md:text-[25px] font-semibold'>Product Size</p>
            <div className='flex items-center justify-start gap-[15px] flex-wrap'>
              <div className={`px-[20px] py-[7px] rounded-lg bg-slate-600 text-[18px] hover:border-[#3894ab] border-[2px] cursor-pointer ${sizes.includes("S")?"bg-green-400 text-black border-[#31809c]":""}`} onClick={()=>setSizes(prev=>prev.includes("S")?prev.filter(item=>item!=="S"):[...prev,"S"])}>S</div>
              <div className={`px-[20px] py-[7px] rounded-lg bg-slate-600 text-[18px] hover:border-[#3894ab] border-[2px] cursor-pointer ${sizes.includes("M")?"bg-green-400 text-black border-[#31809c]":""}`} onClick={()=>setSizes(prev=>prev.includes("M")?prev.filter(item=>item!=="M"):[...prev,"M"])}>M</div>
              <div className={`px-[20px] py-[7px] rounded-lg bg-slate-600 text-[18px] hover:border-[#3894ab] border-[2px] cursor-pointer ${sizes.includes("L")?"bg-green-400 text-black border-[#31809c]":""}`} onClick={()=>setSizes(prev=>prev.includes("L")?prev.filter(item=>item!=="L"):[...prev,"L"])}>L</div>
              <div className={`px-[20px] py-[7px] rounded-lg bg-slate-600 text-[18px] hover:border-[#3894ab] border-[2px] cursor-pointer ${sizes.includes("XL")?"bg-green-400 text-black border-[#31809c]":""}`} onClick={()=>setSizes(prev=>prev.includes("XL")?prev.filter(item=>item!=="XL"):[...prev,"XL"])}>XL</div>
              <div className={`px-[20px] py-[7px] rounded-lg bg-slate-600 text-[18px] hover:border-[#3894ab] border-[2px] cursor-pointer ${sizes.includes("XXL")?"bg-green-400 text-black border-[#31809c]":""}`} onClick={()=>setSizes(prev=>prev.includes("XXL")?prev.filter(item=>item!=="XXL"):[...prev,"XXL"])}>XXL</div>
            </div>
          </div>
          <div className='w-[80%] flex items-center justify-start gap-[10px] mt-[20px]'>
            <input onChange={(e) => setBestSeller(e.target.checked)} checked={bestSeller} type="checkbox" id='checkbox' className='w-[25px] h-[25px] cursor-pointer' />
            <label htmlFor="checkbox" className='text-[18px] md:text-[22px] font-semibold'>
              Add to BestSeller
            </label>
          </div>
          <button disabled={loading} className='w-[180px] px-[20px] py-[14px] rounded-xl bg-[#3a8dab] disabled:opacity-60 flex items-center justify-center gap-[10px] text-[black] font-semibold active:bg-slate-700 active:text-white active:border-[2px] border-white cursor-pointer'>
            {loading ? "Adding..." : "Add Product"}
          </button>
        </form>
      </div>
    </div>
  )
}

export default Add
