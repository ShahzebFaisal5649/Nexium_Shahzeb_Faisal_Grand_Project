"use client";
import dynamic from "next/dynamic";

export default dynamic(() => import("./MatchScene"), { ssr: false, loading: () => <div className="h-[240px] sm:h-[400px]" /> });
