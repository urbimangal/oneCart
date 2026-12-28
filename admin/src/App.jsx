import React, { useContext } from 'react'
import { Navigate, Route, Routes } from "react-router-dom"
import Home from './pages/Home'
import Add from './pages/Add'
import Lists from './pages/Lists'
import Orders from './pages/Orders'
import Sellers from './pages/Sellers'
import Login from './pages/Login'
import { adminDataContext } from './context/AdminContext'

function App() {
  let { adminData, authLoading } = useContext(adminDataContext)

  if (authLoading) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-l from-gray-900 to-cyan-950 flex items-center justify-center text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-gray-300">Verifying session...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      {!adminData ? (
        <Login />
      ) : (
        <Routes>
          <Route path='/' element={<Home />} />
          <Route path='/sellers' element={<Sellers />} />
          <Route path='/add' element={<Add />} />
          <Route path='/lists' element={<Lists />} />
          <Route path='/orders' element={<Orders />} />
          <Route path='/login' element={<Navigate to="/" replace />} />
          <Route path='*' element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </>
  )
}

export default App
