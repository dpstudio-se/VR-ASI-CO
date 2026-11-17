import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  fetchCompanions,
  createCompanion,
  fetchMetrics,
  sendMessage,
  deleteCompanion,
} from "@/lib/companion/api";
import { PERSONALITY_CONFIGS } from "@/lib/companion/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/companion")({
  component: CompanionPage,
});

function CompanionPage() {
  const [selectedCompanionId, setSelectedCompanionId] = useState<string | null>(
    null
  );
  const [messageText, setMessageText] = useState("");
  const [adultMode, setAdultMode] = useState(false);
  const [selectedPersonality, setSelectedPersonality] = useState("aurora");
  const [companionName, setCompanionName] = useState("");

  // Fetch companions
  const companionsQuery = useQuery({
    queryKey: ["companions"],
    queryFn: async () => {
      const req = new Request("", { headers: new Headers() });
      return fetchCompanions(req);
    },
  });

  // Create companion
  const createMutation = useMutation({
    mutationFn: async (data: {
      name: string;
      personalityId: string;
      description?: string;
    }) => {
      const req = new Request("", { headers: new Headers() });
      return createCompanion(data, req);
    },
    onSuccess: () => {
      companionsQuery.refetch();
      setCompanionName("");
    },
  });

  // Send message
  const sendMutation = useMutation({
    mutationFn: async (userMessage: string) => {
      if (!selectedCompanionId) throw new Error("No companion selected");
      const req = new Request("", { headers: new Headers() });
      return sendMessage(
        {
          companionId: selectedCompanionId,
          userMessage,
          adultModeEnabled: adultMode,
        },
        req
      );
    },
    onSuccess: () => {
      setMessageText("");
      companionsQuery.refetch();
    },
  });

  // Delete companion
  const deleteMutation = useMutation({
    mutationFn: async (companionId: string) => {
      const req = new Request("", { headers: new Headers() });
      return deleteCompanion(companionId, req);
    },
    onSuccess: () => {
      setSelectedCompanionId(null);
      companionsQuery.refetch();
    },
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">AI Companion</h1>
          <p className="text-slate-300">
            Create and interact with AI companions powered by VR-ASI-CO
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Sidebar: Create & List */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
              <h2 className="text-xl font-semibold text-white mb-4">
                Create Companion
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Personality
                  </label>
                  <select
                    value={selectedPersonality}
                    onChange={(e) => setSelectedPersonality(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white"
                  >
                    {Object.entries(PERSONALITY_CONFIGS).map(
                      ([key, config]) => (
                        <option key={key} value={key}>
                          {config.name}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Name (optional)
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g., My Luna"
                    value={companionName}
                    onChange={(e) => setCompanionName(e.target.value)}
                    className="w-full"
                  />
                </div>

                <Button
                  onClick={() => {
                    createMutation.mutate({
                      name: companionName || "New Companion",
                      personalityId: selectedPersonality,
                      description: `A ${selectedPersonality} personality companion`,
                    });
                  }}
                  className="w-full"
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending ? "Creating..." : "Create"}
                </Button>
              </div>
            </div>

            {/* Companions List */}
            <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
              <h2 className="text-xl font-semibold text-white mb-4">
                Your Companions
              </h2>

              {companionsQuery.isLoading && (
                <p className="text-slate-400">Loading...</p>
              )}

              {companionsQuery.data && companionsQuery.data.length === 0 && (
                <p className="text-slate-400">
                  No companions yet. Create one to get started!
                </p>
              )}

              <div className="space-y-2">
                {companionsQuery.data?.map((companion: any) => (
                  <div
                    key={companion.id}
                    className={`p-3 rounded border cursor-pointer transition ${
                      selectedCompanionId === companion.id
                        ? "bg-blue-600 border-blue-500 text-white"
                        : "bg-slate-700 border-slate-600 text-slate-200 hover:border-slate-500"
                    }`}
                    onClick={() => setSelectedCompanionId(companion.id)}
                  >
                    <div className="font-medium">{companion.name}</div>
                    <div className="text-xs opacity-75">
                      {companion.personalityId}
                    </div>
                    <div className="text-xs mt-1 opacity-60">
                      Affection: {companion.metrics.affection} • Trust:{" "}
                      {companion.metrics.trust}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Main: Chat */}
          <div className="lg:col-span-2 space-y-6">
            {selectedCompanionId ? (
              <>
                <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
                  <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-semibold text-white">Chat</h2>
                    <Button
                      onClick={() =>
                        deleteMutation.mutate(selectedCompanionId)
                      }
                      disabled={deleteMutation.isPending}
                      className="bg-red-600 hover:bg-red-700"
                      size="sm"
                    >
                      Delete
                    </Button>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <label className="text-sm text-slate-300">
                        Adult Mode
                      </label>
                      <input
                        type="checkbox"
                        checked={adultMode}
                        onChange={(e) => setAdultMode(e.target.checked)}
                        className="w-4 h-4"
                      />
                    </div>

                    <div className="bg-slate-900 rounded p-4 h-96 overflow-y-auto space-y-3">
                      <div className="text-sm text-slate-400">
                        Companion: "Hello! I'm ready to chat with you..."
                      </div>

                      {sendMutation.data && (
                        <>
                          <div className="text-sm text-blue-400 text-right">
                            You: {messageText}
                          </div>
                          <div className="text-sm text-green-400">
                            Companion: {sendMutation.data.response}
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <Input
                        type="text"
                        value={messageText}
                        onChange={(e) => setMessageText(e.target.value)}
                        onKeyPress={(e) => {
                          if (
                            e.key === "Enter" &&
                            messageText.trim() &&
                            !sendMutation.isPending
                          ) {
                            sendMutation.mutate(messageText);
                          }
                        }}
                        placeholder="Type your message..."
                        disabled={sendMutation.isPending}
                      />
                      <Button
                        onClick={() => sendMutation.mutate(messageText)}
                        disabled={
                          !messageText.trim() || sendMutation.isPending
                        }
                      >
                        {sendMutation.isPending ? "..." : "Send"}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Metrics Display */}
                <div className="bg-slate-800 rounded-lg p-6 border border-slate-700">
                  <h3 className="text-lg font-semibold text-white mb-4">
                    Relationship Metrics
                  </h3>
                  <div className="space-y-3">
                    {[
                      { label: "Affection", value: 65, max: 100 },
                      { label: "Trust", value: 55, max: 100 },
                      { label: "Intimacy", value: 25, max: 100 },
                    ].map((metric) => (
                      <div key={metric.label}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-slate-300">{metric.label}</span>
                          <span className="text-slate-400">
                            {metric.value}/{metric.max}
                          </span>
                        </div>
                        <div className="bg-slate-900 rounded-full h-2">
                          <div
                            className="bg-gradient-to-r from-purple-500 to-pink-500 h-2 rounded-full transition-all"
                            style={{
                              width: `${(metric.value / metric.max) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-slate-800 rounded-lg p-12 border border-slate-700 text-center">
                <p className="text-slate-400 text-lg">
                  Select a companion or create a new one to start chatting
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
