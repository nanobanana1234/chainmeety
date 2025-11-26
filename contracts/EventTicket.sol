// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

contract EventTicket is ERC721URIStorage, AccessControl {
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");

    struct TicketInfo {
        uint256 eventId;
        uint256 tierId;
    }

    uint256 private _nextTokenId = 1;

    mapping(uint256 => TicketInfo) public ticketMetadata;
    mapping(address => mapping(uint256 => uint256)) private _eventBalances;

    constructor(address admin) ERC721("ChainMeet Ticket", "CMTIX") {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    function mintTicket(
        address to,
        uint256 eventId,
        uint256 tierId,
        string memory tokenUri
    ) external onlyRole(MINTER_ROLE) returns (uint256 tokenId) {
        tokenId = _nextTokenId++;
        ticketMetadata[tokenId] = TicketInfo({eventId: eventId, tierId: tierId});
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, tokenUri);
        _eventBalances[to][eventId] += 1;
    }

    function eventBalance(address owner, uint256 eventId) external view returns (uint256) {
        return _eventBalances[owner][eventId];
    }

    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = super._update(to, tokenId, auth);
        uint256 eventId = ticketMetadata[tokenId].eventId;

        if (from != address(0)) {
            uint256 balance = _eventBalances[from][eventId];
            if (balance > 0) {
                _eventBalances[from][eventId] = balance - 1;
            }
        }

        if (to != address(0)) {
            _eventBalances[to][eventId] += 1;
        }

        return from;
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721URIStorage, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}

