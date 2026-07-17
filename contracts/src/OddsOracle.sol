// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./MarketContract.sol";

/**
 * @title OddsOracle
 * @notice Oracle contract for AI-generated odds and market resolution
 */
contract OddsOracle {
    struct OracleRecord {
        uint256 odds;
        uint256 confidence;
        string reasoning;
        uint256 timestamp;
        bool verified;
    }

    struct ResolutionRecord {
        bool outcome;
        string evidence;
        uint256 timestamp;
        address resolver;
    }

    address public owner;
    address public factory;

    mapping(address => OracleRecord[]) public oddsHistory;
    mapping(address => ResolutionRecord) public resolutions;

    mapping(address => bool) public authorizedAgents;

    event OddsSubmitted(address indexed market, uint256 odds, uint256 confidence, string reasoning);
    event MarketResolved(address indexed market, bool outcome, string evidence);
    event AgentAuthorized(address indexed agent);
    event AgentRevoked(address indexed agent);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier onlyAuthorized() {
        require(authorizedAgents[msg.sender], "Not authorized");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function authorizeAgent(address agent) external onlyOwner {
        authorizedAgents[agent] = true;
        emit AgentAuthorized(agent);
    }

    function revokeAgent(address agent) external onlyOwner {
        authorizedAgents[agent] = false;
        emit AgentRevoked(agent);
    }

    function submitOdds(
        address market,
        uint256 odds,
        uint256 confidence,
        string calldata reasoning
    ) external onlyAuthorized {
        require(odds <= 10000, "Invalid odds");
        require(confidence <= 10000, "Invalid confidence");

        OracleRecord memory record = OracleRecord({
            odds: odds,
            confidence: confidence,
            reasoning: reasoning,
            timestamp: block.timestamp,
            verified: false
        });

        oddsHistory[market].push(record);

        // Update market odds
        MarketContract(market).updateOdds(odds, confidence, reasoning);

        emit OddsSubmitted(market, odds, confidence, reasoning);
    }

    function resolveMarket(
        address market,
        bool outcome,
        string calldata evidence
    ) external onlyAuthorized {
        require(resolutions[market].timestamp == 0, "Already resolved");

        resolutions[market] = ResolutionRecord({
            outcome: outcome,
            evidence: evidence,
            timestamp: block.timestamp,
            resolver: msg.sender
        });

        MarketContract(market).resolve(outcome);

        emit MarketResolved(market, outcome, evidence);
    }

    function getLatestOdds(address market) external view returns (OracleRecord memory) {
        require(oddsHistory[market].length > 0, "No odds recorded");
        return oddsHistory[market][oddsHistory[market].length - 1];
    }

    function getOddsHistory(address market) external view returns (OracleRecord[] memory) {
        return oddsHistory[market];
    }

    function getResolution(address market) external view returns (ResolutionRecord memory) {
        return resolutions[market];
    }
}
