--!strict
-- RemoteEvents live in ReplicatedStorage/SlopRemotes. The server creates them,
-- the client waits for them.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Remotes = {}

function Remotes.get(name: string): RemoteEvent
	local isServer = RunService:IsServer()
	local folder = ReplicatedStorage:FindFirstChild("SlopRemotes")
	if not folder then
		if isServer then
			local created = Instance.new("Folder")
			created.Name = "SlopRemotes"
			created.Parent = ReplicatedStorage
			folder = created
		else
			folder = ReplicatedStorage:WaitForChild("SlopRemotes")
		end
	end
	assert(folder, "SlopRemotes folder missing")

	local remote = folder:FindFirstChild(name)
	if not remote then
		if isServer then
			local created = Instance.new("RemoteEvent")
			created.Name = name
			created.Parent = folder
			remote = created
		else
			remote = folder:WaitForChild(name)
		end
	end
	return remote :: RemoteEvent
end

return Remotes
