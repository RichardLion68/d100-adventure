import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import CharacterCreator from "./components/CharacterCreator";
import AdventurersTable from "./components/AdventurersTable";
import { CharacterDisplay } from "./components/CharacterDisplay";
import type { Adventurer } from "./components/CharacterDisplay";
import "./App.css";

const queryClient = new QueryClient();

type Screen = "landing" | "characterCreator" | "characterDisplay";

function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>("landing");
  const [selectedAdventurer, setSelectedAdventurer] =
    useState<Adventurer | null>(null);

  const handleCharacterCreated = (adventurer: Adventurer) => {
    setSelectedAdventurer(adventurer);
    setCurrentScreen("characterDisplay");
  };

  if (currentScreen === "characterCreator") {
    return (
      <QueryClientProvider client={queryClient}>
        <CharacterCreator onCharacterCreated={handleCharacterCreated} />
        <AdventurersTable />
      </QueryClientProvider>
    );
  }

  if (currentScreen === "characterDisplay" && selectedAdventurer) {
    return (
      <QueryClientProvider client={queryClient}>
        <CharacterDisplay adventurer={selectedAdventurer} />
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <div className="landing-container">
        <h1 className="game-title">D100 Adventure</h1>
        <div className="button-group">
          <button
            className="game-button primary"
            onClick={() => setCurrentScreen("characterCreator")}
          >
            New Game
          </button>
          <button className="game-button" disabled>
            Load Game
          </button>
          <button className="game-button" disabled>
            Settings
          </button>
        </div>
      </div>
    </QueryClientProvider>
  );
}

export default App;
