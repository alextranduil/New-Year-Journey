import React, { useEffect, useState } from 'react';
import Snowfall from '../components/Snowfall';
import Button from '../components/Button';

interface WelcomeProps {
  onStart: () => void;
}

const Welcome: React.FC<WelcomeProps> = ({ onStart }) => {
  const [showButton, setShowButton] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowButton(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="relative w-full h-screen bg-slate-900 flex flex-col items-center justify-center overflow-hidden">
      <Snowfall />
      
      <div className="z-20 text-center p-8 bg-black/30 backdrop-blur-sm rounded-xl border border-white/10 shadow-2xl animate-fade-in-up">
        <h1 className="text-5xl md:text-7xl font-bold font-christmas gold-text mb-6">
          Welcome to <br/> New Year Journey!
        </h1>
        
        <p className="text-slate-200 text-lg md:text-xl font-fantasy max-w-lg mx-auto mb-8">
          Embark on a magical adventure through the frozen realms. 
          Use your magic gestures to overcome challenges and reach the Castle!
        </p>

        {showButton && (
          <div className="animate-bounce">
            <Button onClick={onStart} className="text-2xl px-10 py-4">
              Start Journey
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Welcome;