// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";

/// @notice Test-only stand-in for the SPACE ID Agent ID contract.
///         Never deployed to mainnet.
contract MockAgentId is ERC721 {
    uint256 private _next = 1;

    constructor() ERC721("Mock Agent ID", "MAID") {}

    function mint(address to) external returns (uint256 id) {
        id = _next++;
        _mint(to, id);
    }
}
