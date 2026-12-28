import React, { createContext, useContext, useEffect, useState } from 'react'
import { authDataContext } from './AuthContext.jsx';
import axios from 'axios';
import { userDataContext } from './UserContext.jsx';
export const shopDataContext=createContext();

function ShopContext({children}) {
    let [products,setProducts]=useState([])
    let {userData}=useContext(userDataContext)
    let {serverUrl}=useContext(authDataContext)
    let [search,setSearch]=useState("")
    let [showSearch,setShowSearch]=useState(false)
    let [cartItem,setCartItem]=useState({});
    let currency="₹"
    let delivery_fee=40;
    const getProducts=async()=>{
        try {
            let result=await axios.get(serverUrl+"/api/product/list",{withCredentials:true})
            setProducts(Array.isArray(result.data) ? result.data : result.data?.products || [])
        } catch (error) {
            console.error("Failed to fetch products:", error.message)
        }
    }
    const addToCart=async(itemId,size)=>{
      if(!size){
        return;
      }
      const prevCart = structuredClone(cartItem);
      let cartData=structuredClone(cartItem);
      if(cartData[itemId]){
        if(cartData[itemId][size]){
          cartData[itemId][size]+=1;
        } else{
          cartData[itemId][size]=1;
        }
      } else{
        cartData[itemId]={};
        cartData[itemId][size]=1;
      }

      setCartItem(cartData)
      if(userData){
        try {
          await axios.post(serverUrl+"/api/cart/add",{itemId,size},{withCredentials:true})
        } catch (error) {
          setCartItem(prevCart)
          console.error(error.response?.data?.message || error.message)
        }
      }
    }
    const getUserCart=async()=>{
      try {
        const result=await axios.post(serverUrl+"/api/cart/get",{},{withCredentials:true});
        setCartItem(result.data || {})
      } catch (error) {
        console.error(error.response?.data?.message || error.message)
      }
    }
    const getCartCount=()=>{
      let totalCount=0;
      for(const items in cartItem){
        for(const item in cartItem[items]){
          try {
            if(cartItem[items][item]>0){
              totalCount+=cartItem[items][item]
            }
          } catch {
          }
        }
      }
      return totalCount;
    }
    const updateQuantity=async(itemId,size,quantity)=>{
      const prevCart = structuredClone(cartItem);
      let cartData=structuredClone(cartItem);
      if (!cartData[itemId]) cartData[itemId] = {};
      cartData[itemId][size]=quantity
      setCartItem(cartData)
      if(userData){
        try {
          await axios.post(serverUrl+"/api/cart/update",{itemId,size,quantity},{withCredentials:true})
        } catch (error) {
          setCartItem(prevCart)
          console.error(error.response?.data?.message || error.message)
        }
      }
    }
    const getCartAmount=()=>{
      let totalAmount=0;
      for(const items in cartItem){
        let itemInfo=products.find((product)=>product._id===items);
        if (!itemInfo) continue;
        for(const item in cartItem[items]){
          try {
            if(cartItem[items][item]>0 && itemInfo.price){
              totalAmount+=itemInfo.price*cartItem[items][item]
            }
          } catch {
          }
        }
      }
      return totalAmount;
    }
    useEffect(()=>{
        getProducts( )
    },[])
    useEffect(()=>{
      if (userData) {
        getUserCart()
      } else {
        setCartItem({})
      }
    },[userData])
    let value={
        products,currency,delivery_fee,getProducts,search,setSearch,showSearch,setShowSearch,cartItem,addToCart,getCartCount,setCartItem,updateQuantity,getCartAmount
    }
  return (
    <div>
      <shopDataContext.Provider value={value}>
        {children}
      </shopDataContext.Provider>
    </div>
  )
}

export default ShopContext
