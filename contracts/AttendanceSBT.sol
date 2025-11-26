// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

contract AttendanceSBT is ERC721, AccessControl {
    bytes32 public constant CHECKIN_ROLE = keccak256("CHECKIN_ROLE");

    struct BadgeInfo {
        uint256 eventId;
        address attendee;
    }

    uint256 private _nextTokenId = 1;
    mapping(uint256 => BadgeInfo) public badgeMetadata;
    mapping(bytes32 => bool) public hasBadge;

    constructor(address admin) ERC721("ChainMeet Attendance Badge", "CMBADGE") {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    function mintAttendance(uint256 eventId, address attendee)
        external
        onlyRole(CHECKIN_ROLE)
        returns (uint256 tokenId)
    {
        bytes32 key = keccak256(abi.encodePacked(eventId, attendee));
        require(!hasBadge[key], "Already checked in");

        tokenId = _nextTokenId++;
        hasBadge[key] = true;
        badgeMetadata[tokenId] = BadgeInfo({eventId: eventId, attendee: attendee});

        _safeMint(attendee, tokenId);
    }

    function hasAttendance(uint256 eventId, address attendee) external view returns (bool) {
        return hasBadge[keccak256(abi.encodePacked(eventId, attendee))];
    }

    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = super._update(to, tokenId, auth);
        require(from == address(0) || to == address(0), "SBT: non-transferable");
        return from;
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}

