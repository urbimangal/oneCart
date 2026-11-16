import React from 'react'
import { MdOutlineDashboard } from "react-icons/md";
import { IoIosAddCircleOutline } from "react-icons/io";
import { FaRegListAlt, FaStore } from "react-icons/fa";
import { SiTicktick } from "react-icons/si";
import { useNavigate, useLocation } from 'react-router-dom';

function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { label: "Dashboard", path: "/", icon: <MdOutlineDashboard className='w-[20px] h-[20px]' /> },
    { label: "Vendors / Applications", path: "/sellers", icon: <FaStore className='w-[19px] h-[19px]' /> },
    { label: "View Orders", path: "/orders", icon: <SiTicktick className='w-[20px] h-[20px]' /> },
    { label: "List Items", path: "/lists", icon: <FaRegListAlt className='w-[20px] h-[20px]' /> },
    { label: "Add Items", path: "/add", icon: <IoIosAddCircleOutline className='w-[20px] h-[20px]' /> },
  ];

  return (
    <div className='w-[18%] min-h-[100vh] border-r-[1px] border-gray-800 py-[60px] fixed left-0 top-0 bg-[#0d1616] z-0'>
      <div className='flex flex-col gap-3 pt-[40px] px-3 text-[14px]'>
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <div
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex items-center justify-center md:justify-start gap-3 border rounded-xl px-3 py-2.5 cursor-pointer transition-all ${
                isActive
                  ? "bg-[#357a7e] text-white border-teal-500 font-semibold shadow-md shadow-teal-950/40"
                  : "border-gray-800 text-gray-400 hover:text-white hover:bg-gray-800/60"
              }`}
            >
              {item.icon}
              <p className='hidden md:block'>{item.label}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default Sidebar;
