--[[
  Animated Lower Thirds: OBS hotkeys.

  Add this file in OBS under Tools -> Scripts, assign keys under
  Settings -> Hotkeys (search for "Lower Thirds"), and turn on "OBS hotkeys"
  in the control panel settings.

  A dock page cannot receive OBS hotkeys, so on every key press this script
  rewrites hotkeys-state.js (next to this file) and the control panel picks
  the change up. See js/panel/hotkeys.js for the other half.
--]]

local obs = obslua

-- How many lower thirds and presets get their own hotkeys.
local LOWER_THIRDS = 4
local PRESETS = 10

local STATE_FILE = "hotkeys-state.js"

local hotkeys = {}
local press_count = 0

local function write_action(action)
  press_count = press_count + 1
  local file, problem = io.open(script_path() .. STATE_FILE, "w")
  if not file then
    obs.script_log(obs.LOG_WARNING, "Lower Thirds: cannot write " .. STATE_FILE .. ": " .. tostring(problem))
    return
  end
  file:write(string.format(
    'window.ALT_HOTKEY_STATE = { seq: "%d-%d", action: "%s" };\n',
    os.time(), press_count, action))
  file:close()
end

local function define(id, label, action)
  table.insert(hotkeys, { id = id, label = label, action = action, handle = nil })
end

define("alt_master", "Lower Thirds: output on/off", "master")
define("alt_supporters", "Lower Thirds: supporter line on/off", "supporters")
for lt = 1, LOWER_THIRDS do
  define("alt_toggle_" .. lt, "Lower Thirds: show/hide #" .. lt, "toggle:" .. lt)
  define("alt_next_" .. lt, "Lower Thirds: next preset on #" .. lt, "next:" .. lt)
  for preset = 1, PRESETS do
    define(
      string.format("alt_preset_%d_%d", lt, preset),
      string.format("Lower Thirds: load preset %d on #%d", preset, lt),
      string.format("preset:%d:%d", lt, preset))
  end
end

function script_description()
  return "Hotkeys for the Animated Lower Thirds control panel."
end

function script_load(settings)
  for _, hotkey in ipairs(hotkeys) do
    hotkey.handle = obs.obs_hotkey_register_frontend(hotkey.id, hotkey.label, function(pressed)
      if pressed then write_action(hotkey.action) end
    end)
    local saved = obs.obs_data_get_array(settings, hotkey.id)
    obs.obs_hotkey_load(hotkey.handle, saved)
    obs.obs_data_array_release(saved)
  end
  -- Make sure the file exists, so the panel has a starting point.
  write_action("none")
end

function script_save(settings)
  for _, hotkey in ipairs(hotkeys) do
    local saved = obs.obs_hotkey_save(hotkey.handle)
    obs.obs_data_set_array(settings, hotkey.id, saved)
    obs.obs_data_array_release(saved)
  end
end
