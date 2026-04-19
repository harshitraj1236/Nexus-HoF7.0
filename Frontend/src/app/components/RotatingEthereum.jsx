import React from "react";
import ethImg from "./assets/eth.png";

export default function RotatingEthereum() {
  return (
    <div className="flex items-center justify-center w-full h-full">
      <div className="eth-container">
        <img src={ethImg} alt="Ethereum" className="eth-img" />
      </div>
    </div>
  );
}