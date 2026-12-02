--!strict
-- Makes up the title and caption of a piece of slop.
local STYLES = {
	"Ultra-HD",
	"Cinematic",
	"Hyper-Real",
	"Uncanny",
	"Glowing",
	"Majestic",
	"8K",
	"Sad",
	"Wholesome",
	"Trending",
	"Mega",
	"Cursed",
}
local SUBJECTS = {
	"Shrimp Jesus",
	"Cat in a Suit",
	"Eagle Made of Bread",
	"Six-Fingered Grandma",
	"Crying Dolphin Lawyer",
	"Lasagna Skyscraper",
	"Baby Peacock Soldier",
	"Wooden Angel Tractor",
	"Spaghetti Cathedral",
	"Burger Whale",
	"Tiny House Full of Puppies",
	"Mountain Made of Cheese",
}
local CAPTIONS = {
	"Wow, so real!",
	"Nobody is talking about this",
	"Like if you love this",
	"Amen",
	"Thanks for 1M!",
	"Only 1% will understand",
	"Share before it's deleted",
	"This took me 5 years",
	"Type YES if you see it",
}

local SlopText = {}

-- Returns title, caption.
function SlopText.make(rng: Random): (string, string)
	local style = STYLES[rng:NextInteger(1, #STYLES)]
	local subject = SUBJECTS[rng:NextInteger(1, #SUBJECTS)]
	local caption = CAPTIONS[rng:NextInteger(1, #CAPTIONS)]
	return style .. " " .. subject, caption
end

return SlopText
