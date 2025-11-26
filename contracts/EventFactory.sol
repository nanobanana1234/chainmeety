// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

import {EventTicket} from "./EventTicket.sol";
import {AttendanceSBT} from "./AttendanceSBT.sol";

contract EventFactory is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct EventCore {
        uint256 id;
        address organizer;
        string metadataURI;
        uint64 startTime;
        uint64 endTime;
        bool active;
    }

    struct TicketTier {
        string name;
        uint256 price;
        uint32 maxSupply;
        uint32 sold;
        address paymentToken; // address(0) means native MATIC
    }

    EventTicket public immutable ticketContract;
    AttendanceSBT public immutable attendanceSBT;
    address public protocolTreasury;
    uint96 public platformFeeBps = 250; // 2.5%

    uint256 public nextEventId = 1;

    mapping(uint256 => EventCore) public events;
    mapping(uint256 => mapping(uint256 => TicketTier)) public ticketTiers;
    mapping(uint256 => uint256) public ticketTierCount;
    mapping(uint256 => mapping(address => bool)) public checkInSigners;

    event EventCreated(uint256 indexed eventId, address indexed organizer, string metadataURI);
    event TicketTierAdded(uint256 indexed eventId, uint256 indexed tierId, string name, uint256 price, uint32 maxSupply, address paymentToken);
    event TicketPurchased(uint256 indexed eventId, uint256 indexed tierId, uint256 tokenId, address indexed buyer, uint256 pricePaid, address paymentToken);
    event EventStatusUpdated(uint256 indexed eventId, bool active);
    event AttendanceRecorded(uint256 indexed eventId, address indexed attendee, uint256 badgeId);
    event PlatformFeeUpdated(uint96 feeBps);
    event ProtocolTreasuryUpdated(address treasury);
    event CheckInSignerUpdated(uint256 indexed eventId, address indexed signer, bool allowed);

    error InvalidTier();
    error InvalidEvent();
    error EventClosed();
    error SupplyExceeded();
    error Unauthorized();
    error InvalidPayment();

    constructor(address owner_, address treasury_) Ownable(owner_) {
        require(treasury_ != address(0), "Treasury required");

        ticketContract = new EventTicket(address(this));
        attendanceSBT = new AttendanceSBT(address(this));
        protocolTreasury = treasury_;

        attendanceSBT.grantRole(attendanceSBT.CHECKIN_ROLE(), address(this));
    }

    struct CreateEventParams {
        string metadataURI;
        uint64 startTime;
        uint64 endTime;
    }

    struct TicketTierParams {
        string name;
        uint256 price;
        uint32 maxSupply;
        address paymentToken;
    }

    function createEvent(CreateEventParams calldata params, TicketTierParams[] calldata tiers) external returns (uint256 eventId) {
        require(bytes(params.metadataURI).length > 0, "Metadata required");
        require(params.startTime < params.endTime, "Invalid time range");
        require(params.startTime >= block.timestamp, "Start time in past");
        require(tiers.length > 0, "Tier required");

        eventId = nextEventId++;
        events[eventId] = EventCore({
            id: eventId,
            organizer: msg.sender,
            metadataURI: params.metadataURI,
            startTime: params.startTime,
            endTime: params.endTime,
            active: true
        });

        for (uint256 i = 0; i < tiers.length; i++) {
            require(tiers[i].maxSupply > 0, "Invalid supply");
            require(tiers[i].price > 0, "Invalid price");

            ticketTiers[eventId][i] = TicketTier({
                name: tiers[i].name,
                price: tiers[i].price,
                maxSupply: tiers[i].maxSupply,
                sold: 0,
                paymentToken: tiers[i].paymentToken
            });

            emit TicketTierAdded(eventId, i, tiers[i].name, tiers[i].price, tiers[i].maxSupply, tiers[i].paymentToken);
        }

        ticketTierCount[eventId] = tiers.length;

        emit EventCreated(eventId, msg.sender, params.metadataURI);
    }

    function setEventStatus(uint256 eventId, bool active) external {
        EventCore storage core = events[eventId];
        if (core.organizer == address(0)) revert InvalidEvent();
        if (core.organizer != msg.sender && owner() != msg.sender) revert Unauthorized();
        core.active = active;
        emit EventStatusUpdated(eventId, active);
    }

    function setCheckInSigner(uint256 eventId, address signer, bool allowed) external {
        EventCore memory core = events[eventId];
        if (core.organizer == address(0)) revert InvalidEvent();
        if (core.organizer != msg.sender) revert Unauthorized();
        checkInSigners[eventId][signer] = allowed;
        emit CheckInSignerUpdated(eventId, signer, allowed);
    }

    function purchaseTicket(uint256 eventId, uint256 tierId, uint256 quantity)
        external
        payable
        nonReentrant
        returns (uint256[] memory tokenIds)
    {
        EventCore memory core = events[eventId];
        if (core.organizer == address(0)) revert InvalidEvent();
        if (!core.active || block.timestamp > core.endTime) revert EventClosed();
        if (quantity == 0 || quantity > 10) revert InvalidTier();

        TicketTier storage tier = ticketTiers[eventId][tierId];
        if (tier.maxSupply == 0) revert InvalidTier();
        if (tier.sold + quantity > tier.maxSupply) revert SupplyExceeded();

        uint256 totalCost = tier.price * quantity;
        uint256 platformFee = (totalCost * platformFeeBps) / 10_000;
        uint256 organizerAmount = totalCost - platformFee;

        if (tier.paymentToken == address(0)) {
            if (msg.value < totalCost) revert InvalidPayment();
            if (platformFee > 0) {
                (bool feeSent, ) = protocolTreasury.call{value: platformFee}("");
                require(feeSent, "Fee transfer failed");
            }
            (bool sent, ) = core.organizer.call{value: organizerAmount}("");
            require(sent, "Payment failed");
            if (msg.value > totalCost) {
                (bool refund, ) = msg.sender.call{value: msg.value - totalCost}("");
                require(refund, "Refund failed");
            }
        } else {
            IERC20 token = IERC20(tier.paymentToken);
            if (platformFee > 0) {
                token.safeTransferFrom(msg.sender, protocolTreasury, platformFee);
            }
            token.safeTransferFrom(msg.sender, core.organizer, organizerAmount);
        }

        tier.sold += uint32(quantity);
        tokenIds = new uint256[](quantity);
        for (uint256 i = 0; i < quantity; i++) {
            uint256 tokenId = ticketContract.mintTicket(msg.sender, eventId, tierId, core.metadataURI);
            tokenIds[i] = tokenId;
            emit TicketPurchased(eventId, tierId, tokenId, msg.sender, tier.price, tier.paymentToken);
        }
    }

    function markAttendance(uint256 eventId, address attendee) external returns (uint256 badgeTokenId) {
        EventCore memory core = events[eventId];
        if (core.organizer == address(0)) revert InvalidEvent();
        bool authorized = msg.sender == core.organizer || checkInSigners[eventId][msg.sender];
        if (!authorized) revert Unauthorized();

        require(ticketContract.eventBalance(attendee, eventId) > 0, "No ticket");
        badgeTokenId = attendanceSBT.mintAttendance(eventId, attendee);
        emit AttendanceRecorded(eventId, attendee, badgeTokenId);
    }

    function setProtocolTreasury(address treasury) external onlyOwner {
        require(treasury != address(0), "Invalid treasury");
        protocolTreasury = treasury;
        emit ProtocolTreasuryUpdated(treasury);
    }

    function setPlatformFeeBps(uint96 feeBps) external onlyOwner {
        require(feeBps <= 1_000, "Fee too high"); // max 10%
        platformFeeBps = feeBps;
        emit PlatformFeeUpdated(feeBps);
    }

    function getTicketTier(uint256 eventId, uint256 tierId) external view returns (TicketTier memory) {
        TicketTier memory tier = ticketTiers[eventId][tierId];
        if (tier.maxSupply == 0) revert InvalidTier();
        return tier;
    }

    function getEvent(uint256 eventId) external view returns (EventCore memory, TicketTier[] memory tiers) {
        EventCore memory core = events[eventId];
        if (core.organizer == address(0)) revert InvalidEvent();
        uint256 tierCount = ticketTierCount[eventId];
        tiers = new TicketTier[](tierCount);
        for (uint256 i = 0; i < tierCount; i++) {
            tiers[i] = ticketTiers[eventId][i];
        }
        return (core, tiers);
    }

    function listEvents(uint256 offset, uint256 limit) external view returns (EventCore[] memory) {
        uint256 size = nextEventId - 1;
        if (offset >= size) {
            return new EventCore[](0);
        }
        uint256 end = offset + limit;
        if (end > size) {
            end = size;
        }
        uint256 count = end - offset;
        EventCore[] memory result = new EventCore[](count);
        uint256 idx = 0;
        for (uint256 i = offset; i < end; i++) {
            result[idx++] = events[i + 1];
        }
        return result;
    }

    receive() external payable {}
}

